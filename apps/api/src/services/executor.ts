import type { Message, PromptAttachment, ThinkingLevel, ToolId } from "@promptos/shared";
import { modelSupportsVision } from "@promptos/shared";
import { InvalidApiKeyError } from "../errors.js";
import { listModelsForTool } from "./modelCatalog.js";

export interface StreamCallbacks {
  onToken: (token: string) => void;
  onDone: (usage: { inputTokens: number; outputTokens: number }) => void;
  onError: (error: Error) => void;
}

export interface StreamCompletionOptions {
  attachments?: PromptAttachment[];
  thinkingLevel?: ThinkingLevel;
  conversationHistory?: Message[];
}

const MAX_HISTORY_TURNS = 10;

function buildHistoryMessages(history: Message[]): Array<{ role: "user" | "assistant"; content: string }> {
  return history
    .slice(-MAX_HISTORY_TURNS)
    .filter((m): m is Message & { role: "user" | "assistant" } => m.role === "user" || m.role === "assistant")
    .map((m) => ({ role: m.role, content: m.content }));
}

function withHistoryPrefix(userPrompt: string, conversationHistory?: Message[]): string {
  const turns = buildHistoryMessages(conversationHistory ?? []);
  if (turns.length === 0) return userPrompt;
  const block = turns.map((m) => `${m.role}: ${m.content}`).join("\n");
  return `Previous context:\n${block}\n\nCurrent request:\n${userPrompt}`;
}

async function assertApiKeyValid(toolId: ToolId, apiKey: string): Promise<void> {
  switch (toolId) {
    case "openai":
    case "groq":
    case "xai": {
      const baseURL =
        toolId === "groq"
          ? "https://api.groq.com/openai/v1"
          : toolId === "xai"
            ? "https://api.x.ai/v1"
            : undefined;
      const { default: OpenAI } = await import("openai");
      const client = new OpenAI({ apiKey, baseURL });
      await client.models.list();
      return;
    }
    case "anthropic": {
      const { default: Anthropic } = await import("@anthropic-ai/sdk");
      const client = new Anthropic({ apiKey });
      await client.messages.create({
        model: "claude-haiku-4-5",
        max_tokens: 1,
        messages: [{ role: "user", content: "hi" }],
      });
      return;
    }
    case "gemini": {
      const { GoogleGenerativeAI } = await import("@google/generative-ai");
      const genAI = new GoogleGenerativeAI(apiKey);
      const model = genAI.getGenerativeModel({ model: "gemini-2.0-flash" });
      await model.generateContent("hi");
      return;
    }
    case "perplexity": {
      const res = await fetch("https://api.perplexity.ai/chat/completions", {
        method: "POST",
        headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({ model: "sonar", messages: [{ role: "user", content: "hi" }], max_tokens: 1 }),
      });
      if (!res.ok) throw new InvalidApiKeyError(toolId);
      return;
    }
    case "mistral": {
      const { Mistral } = await import("@mistralai/mistralai");
      const client = new Mistral({ apiKey });
      await client.chat.complete({
        model: "mistral-small",
        messages: [{ role: "user", content: "hi" }],
        maxTokens: 1,
      });
      return;
    }
    case "local_llama":
      return;
    default:
      throw new InvalidApiKeyError(toolId);
  }
}

export async function validateApiKey(toolId: ToolId, apiKey: string): Promise<string[]> {
  try {
    await assertApiKeyValid(toolId, apiKey);
  } catch {
    throw new InvalidApiKeyError(toolId);
  }
  return listModelsForTool(toolId, apiKey);
}

export async function streamCompletion(
  toolId: ToolId,
  model: string,
  apiKey: string,
  systemPrompt: string,
  userPrompt: string,
  callbacks: StreamCallbacks,
  options: StreamCompletionOptions = {},
): Promise<void> {
  const attachments = options.attachments ?? [];
  const conversationHistory = options.conversationHistory;
  if (attachments.length > 0 && !modelSupportsVision(toolId, model)) {
    callbacks.onError(new Error(`Model ${model} does not support image input`));
    return;
  }

  try {
    switch (toolId) {
      case "openai":
      case "groq":
      case "xai":
        await streamOpenAICompatible(
          toolId,
          model,
          apiKey,
          systemPrompt,
          userPrompt,
          callbacks,
          attachments,
          options.thinkingLevel,
          options.conversationHistory,
        );
        break;
      case "anthropic":
        await streamAnthropic(
          model,
          apiKey,
          systemPrompt,
          userPrompt,
          callbacks,
          attachments,
          options.conversationHistory,
        );
        break;
      case "gemini":
        await streamGemini(
          model,
          apiKey,
          systemPrompt,
          userPrompt,
          callbacks,
          attachments,
          options.conversationHistory,
        );
        break;
      case "perplexity":
        await streamPerplexity(model, apiKey, systemPrompt, userPrompt, callbacks, options.conversationHistory);
        break;
      case "mistral":
        await streamMistral(model, apiKey, systemPrompt, userPrompt, callbacks, options.conversationHistory);
        break;
      default:
        callbacks.onError(new Error(`Unsupported tool: ${toolId}`));
    }
  } catch (err) {
    callbacks.onError(err instanceof Error ? err : new Error(String(err)));
  }
}

async function streamOpenAICompatible(
  toolId: ToolId,
  model: string,
  apiKey: string,
  systemPrompt: string,
  userPrompt: string,
  callbacks: StreamCallbacks,
  attachments: PromptAttachment[] = [],
  thinkingLevel?: ThinkingLevel,
  conversationHistory?: Message[],
): Promise<void> {
  const { default: OpenAI } = await import("openai");
  const baseURL =
    toolId === "groq"
      ? "https://api.groq.com/openai/v1"
      : toolId === "xai"
        ? "https://api.x.ai/v1"
        : undefined;

  const client = new OpenAI({ apiKey, baseURL });

  type ContentPart =
    | { type: "text"; text: string }
    | { type: "image_url"; image_url: { url: string } };

  const userContent: ContentPart[] = [{ type: "text", text: userPrompt }];
  if (attachments.length > 0 && toolId !== "groq") {
    for (const att of attachments) {
      userContent.push({
        type: "image_url",
        image_url: { url: `data:${att.mimeType};base64,${att.data}` },
      });
    }
  }

  const historyMessages = buildHistoryMessages(conversationHistory ?? []);
  type OpenAIMessage =
    | { role: "system"; content: string }
    | { role: "user"; content: string | ContentPart[] }
    | { role: "assistant"; content: string };

  const messages: OpenAIMessage[] = [
    { role: "system", content: systemPrompt },
    ...historyMessages.map((turn) => ({
      role: turn.role,
      content: turn.content,
    })),
    {
      role: "user",
      content: attachments.length > 0 && toolId !== "groq" ? userContent : userPrompt,
    },
  ];

  const stream = await client.chat.completions.create({
    model,
    stream: true,
    messages,
    ...(thinkingLevel === "deep" && model === "o3-mini" ? { reasoning_effort: "high" as const } : {}),
  });

  let outputTokens = 0;
  for await (const chunk of stream) {
    const token = chunk.choices[0]?.delta?.content ?? "";
    if (token) {
      outputTokens++;
      callbacks.onToken(token);
    }
  }
  callbacks.onDone({
    inputTokens: Math.ceil((systemPrompt.length + userPrompt.length) / 4) + attachments.length * 500,
    outputTokens,
  });
}

async function streamAnthropic(
  model: string,
  apiKey: string,
  systemPrompt: string,
  userPrompt: string,
  callbacks: StreamCallbacks,
  attachments: PromptAttachment[] = [],
  conversationHistory?: Message[],
): Promise<void> {
  const { default: Anthropic } = await import("@anthropic-ai/sdk");
  const client = new Anthropic({ apiKey });

  type ContentBlock =
    | { type: "text"; text: string }
    | { type: "image"; source: { type: "base64"; media_type: "image/jpeg" | "image/png" | "image/webp" | "image/gif"; data: string } };

  const content: ContentBlock[] = [];
  for (const att of attachments) {
    content.push({
      type: "image",
      source: {
        type: "base64",
        media_type: att.mimeType as "image/jpeg" | "image/png" | "image/webp" | "image/gif",
        data: att.data,
      },
    });
  }
  content.push({ type: "text", text: userPrompt });

  const historyMessages = buildHistoryMessages(conversationHistory ?? []);
  const stream = client.messages.stream({
    model,
    max_tokens: 4096,
    system: systemPrompt,
    messages: [
      ...historyMessages,
      { role: "user", content: attachments.length > 0 ? content : userPrompt },
    ],
  });

  let outputTokens = 0;
  stream.on("text", (text) => {
    outputTokens++;
    callbacks.onToken(text);
  });

  const finalMessage = await stream.finalMessage();
  callbacks.onDone({
    inputTokens: finalMessage.usage.input_tokens,
    outputTokens: finalMessage.usage.output_tokens,
  });
}

async function streamGemini(
  model: string,
  apiKey: string,
  systemPrompt: string,
  userPrompt: string,
  callbacks: StreamCallbacks,
  attachments: PromptAttachment[] = [],
  conversationHistory?: Message[],
): Promise<void> {
  const { GoogleGenerativeAI } = await import("@google/generative-ai");
  const genAI = new GoogleGenerativeAI(apiKey);
  const geminiModel = genAI.getGenerativeModel({
    model,
    systemInstruction: systemPrompt,
  });

  const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];
  for (const att of attachments) {
    parts.push({ inlineData: { mimeType: att.mimeType, data: att.data } });
  }
  parts.push({ text: userPrompt });

  const historyTurns = buildHistoryMessages(conversationHistory ?? []);
  const contents = [
    ...historyTurns.map((turn) => ({
      role: turn.role === "assistant" ? ("model" as const) : ("user" as const),
      parts: [{ text: turn.content }],
    })),
    {
      role: "user" as const,
      parts: attachments.length > 0 ? parts : [{ text: userPrompt }],
    },
  ];

  const result = await geminiModel.generateContentStream(
    historyTurns.length > 0 || attachments.length > 0 ? { contents } : userPrompt,
  );
  let outputTokens = 0;
  for await (const chunk of result.stream) {
    const text = chunk.text();
    if (text) {
      outputTokens++;
      callbacks.onToken(text);
    }
  }
  callbacks.onDone({
    inputTokens: Math.ceil((systemPrompt.length + userPrompt.length) / 4) + attachments.length * 500,
    outputTokens,
  });
}

async function streamPerplexity(
  model: string,
  apiKey: string,
  systemPrompt: string,
  userPrompt: string,
  callbacks: StreamCallbacks,
  conversationHistory?: Message[],
): Promise<void> {
  const mergedPrompt = withHistoryPrefix(userPrompt, conversationHistory);
  const res = await fetch("https://api.perplexity.ai/chat/completions", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model,
      stream: true,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: mergedPrompt },
      ],
    }),
  });

  if (!res.ok || !res.body) throw new InvalidApiKeyError("perplexity");

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let outputTokens = 0;
  let buffer = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";

    for (const line of lines) {
      if (!line.startsWith("data: ") || line === "data: [DONE]") continue;
      try {
        const parsed = JSON.parse(line.slice(6)) as {
          choices?: Array<{ delta?: { content?: string } }>;
        };
        const token = parsed.choices?.[0]?.delta?.content ?? "";
        if (token) {
          outputTokens++;
          callbacks.onToken(token);
        }
      } catch {
        // skip malformed SSE chunks
      }
    }
  }

  callbacks.onDone({
    inputTokens: Math.ceil((systemPrompt.length + mergedPrompt.length) / 4),
    outputTokens,
  });
}

async function streamMistral(
  model: string,
  apiKey: string,
  systemPrompt: string,
  userPrompt: string,
  callbacks: StreamCallbacks,
  conversationHistory?: Message[],
): Promise<void> {
  const mergedPrompt = withHistoryPrefix(userPrompt, conversationHistory);
  const { Mistral } = await import("@mistralai/mistralai");
  const client = new Mistral({ apiKey });
  const stream = await client.chat.stream({
    model,
    messages: [
      { role: "system", content: systemPrompt },
      { role: "user", content: mergedPrompt },
    ],
  });

  let outputTokens = 0;
  for await (const event of stream) {
    const raw = event.data.choices[0]?.delta?.content ?? "";
    const token = typeof raw === "string" ? raw : "";
    if (token) {
      outputTokens++;
      callbacks.onToken(token);
    }
  }
  callbacks.onDone({
    inputTokens: Math.ceil((systemPrompt.length + mergedPrompt.length) / 4),
    outputTokens,
  });
}

export async function completeOnce(
  toolId: ToolId,
  model: string,
  apiKey: string,
  systemPrompt: string,
  userPrompt: string,
): Promise<string> {
  let result = "";
  await streamCompletion(toolId, model, apiKey, systemPrompt, userPrompt, {
    onToken: (t) => { result += t; },
    onDone: () => {},
    onError: (e) => { throw e; },
  });
  return result;
}

export interface ImageGenerationResult {
  imageBase64: string;
  mimeType: string;
  text?: string;
  outputTokens: number;
}

/** Gemini 2.5 Flash Image (aka Nano Banana) */
export async function generateImage(
  apiKey: string,
  prompt: string,
  model = "gemini-2.5-flash-image",
): Promise<ImageGenerationResult> {
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          responseModalities: ["IMAGE", "TEXT"],
        },
      }),
    },
  );

  if (!res.ok) {
    const errBody = await res.text();
    throw new Error(`Image generation failed: ${errBody.slice(0, 200)}`);
  }

  const data = (await res.json()) as {
    candidates?: Array<{
      content?: {
        parts?: Array<{
          text?: string;
          inlineData?: { mimeType?: string; data?: string };
        }>;
      };
    }>;
  };

  let imageBase64 = "";
  let mimeType = "image/png";
  let text = "";

  for (const part of data.candidates?.[0]?.content?.parts ?? []) {
    if (part.text) text += part.text;
    if (part.inlineData?.data) {
      imageBase64 = part.inlineData.data;
      mimeType = part.inlineData.mimeType ?? "image/png";
    }
  }

  if (!imageBase64) {
    throw new Error(text || "No image returned from Gemini Nano Banana");
  }

  return { imageBase64, mimeType, text: text || undefined, outputTokens: 1290 };
}

/** OpenAI DALL·E / gpt-image models */
export async function generateOpenAiImage(
  apiKey: string,
  prompt: string,
  model = "dall-e-3",
): Promise<ImageGenerationResult> {
  const { default: OpenAI } = await import("openai");
  const client = new OpenAI({ apiKey });

  const isGptImage = model.startsWith("gpt-image");
  const response = await client.images.generate({
    model,
    prompt,
    n: 1,
    ...(isGptImage
      ? { size: "1024x1024" as const }
      : {
          size: model === "dall-e-3" ? ("1024x1024" as const) : ("512x512" as const),
          response_format: "b64_json" as const,
        }),
  });

  const first = response.data?.[0];
  if (!first) {
    throw new Error("No image returned from OpenAI");
  }

  let imageBase64 = "";
  if ("b64_json" in first && typeof first.b64_json === "string" && first.b64_json) {
    imageBase64 = first.b64_json;
  } else if ("url" in first && typeof first.url === "string" && first.url) {
    imageBase64 = await fetchImageAsBase64(first.url);
  }

  if (!imageBase64) {
    throw new Error("No image returned from OpenAI");
  }

  return { imageBase64, mimeType: "image/png", outputTokens: 0 };
}

async function fetchImageAsBase64(url: string): Promise<string> {
  const res = await fetch(url);
  if (!res.ok) throw new Error("Failed to download generated image");
  const buffer = await res.arrayBuffer();
  return Buffer.from(buffer).toString("base64");
}
