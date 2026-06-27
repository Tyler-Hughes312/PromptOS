import type { ToolId } from "@promptos/shared";
import { TOOL_REGISTRY } from "@promptos/shared";

function registryFallback(toolId: ToolId): string[] {
  return [...TOOL_REGISTRY[toolId].models];
}

function uniqueSorted(ids: string[]): string[] {
  return [...new Set(ids)].sort((a, b) => a.localeCompare(b));
}

function isOpenAiImageModel(id: string): boolean {
  const lower = id.toLowerCase();
  return lower.startsWith("dall-e") || lower.startsWith("gpt-image");
}

/** Chat, reasoning, and image models — exclude embeddings/audio/etc. */
function isOpenAiRoutingModel(id: string): boolean {
  const lower = id.toLowerCase();
  if (isOpenAiImageModel(id)) return true;

  const excluded =
    lower.includes("embed") ||
    lower.includes("whisper") ||
    lower.includes("tts") ||
    lower.includes("realtime") ||
    lower.includes("moderation") ||
    lower.includes("transcribe") ||
    lower.includes("sora") ||
    lower.includes("audio") ||
    lower.includes("search") ||
    lower.startsWith("text-") ||
    lower.startsWith("davinci") ||
    lower.startsWith("babbage") ||
    lower.startsWith("curie") ||
    lower.startsWith("ada");

  if (excluded) return false;

  return (
    lower.startsWith("gpt-") ||
    lower.startsWith("chatgpt") ||
    /^o[0-9]/.test(lower) ||
    lower.startsWith("ft:gpt-") ||
    lower.startsWith("ft:o")
  );
}

function isGeminiChatModel(id: string): boolean {
  const lower = id.toLowerCase();
  if (lower.includes("embed") || lower.includes("aqa") || lower.includes("imagen")) {
    return false;
  }
  return lower.startsWith("gemini");
}

function isMistralChatModel(id: string): boolean {
  const lower = id.toLowerCase();
  return !lower.includes("embed");
}

async function listAllOpenAiModels(
  apiKey: string,
  baseURL: string | undefined,
  filter: (id: string) => boolean,
): Promise<string[]> {
  const { default: OpenAI } = await import("openai");
  const client = new OpenAI({ apiKey, baseURL });
  const ids: string[] = [];

  for await (const model of client.models.list()) {
    if (filter(model.id)) ids.push(model.id);
  }

  return uniqueSorted(ids);
}

async function listAnthropicModels(apiKey: string): Promise<string[]> {
  const res = await fetch("https://api.anthropic.com/v1/models?limit=100", {
    headers: {
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
    },
  });

  if (!res.ok) {
    throw new Error(`Anthropic models list failed (${res.status})`);
  }

  const body = (await res.json()) as { data?: Array<{ id?: string }> };
  const ids = (body.data ?? [])
    .map((m) => m.id ?? "")
    .filter((id) => id.length > 0);

  return uniqueSorted(ids);
}

export async function listModelsForTool(toolId: ToolId, apiKey: string): Promise<string[]> {
  const fallback = registryFallback(toolId);

  try {
    switch (toolId) {
      case "openai": {
        const models = await listAllOpenAiModels(apiKey, undefined, isOpenAiRoutingModel);
        return models.length > 0 ? models : fallback;
      }
      case "groq": {
        const models = await listAllOpenAiModels(apiKey, "https://api.groq.com/openai/v1", () => true);
        return models.length > 0 ? models : fallback;
      }
      case "xai": {
        const models = await listAllOpenAiModels(apiKey, "https://api.x.ai/v1", () => true);
        return models.length > 0 ? models : fallback;
      }
      case "anthropic": {
        try {
          const models = await listAnthropicModels(apiKey);
          if (models.length > 0) return models;
        } catch {
          const { default: Anthropic } = await import("@anthropic-ai/sdk");
          const client = new Anthropic({ apiKey });
          const page = await client.models.list({ limit: 100 });
          const models = uniqueSorted(page.data.map((m) => m.id));
          if (models.length > 0) return models;
        }
        return fallback;
      }
      case "gemini": {
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(apiKey)}&pageSize=100`,
        );
        if (!res.ok) return fallback;
        const body = (await res.json()) as { models?: Array<{ name?: string }> };
        const models = uniqueSorted(
          (body.models ?? [])
            .map((m) => m.name?.replace(/^models\//, "") ?? "")
            .filter((id) => id.length > 0 && isGeminiChatModel(id)),
        );
        return models.length > 0 ? models : fallback;
      }
      case "mistral": {
        const { Mistral } = await import("@mistralai/mistralai");
        const client = new Mistral({ apiKey });
        const page = await client.models.list();
        const models = uniqueSorted((page.data ?? []).map((m) => m.id).filter(isMistralChatModel));
        return models.length > 0 ? models : fallback;
      }
      case "perplexity":
        return fallback;
      case "local_llama":
        return fallback;
      default:
        return fallback;
    }
  } catch {
    return fallback;
  }
}

/** True when stored models look like the old hardcoded 3-model cap. */
export function looksStaleModelCatalog(toolId: ToolId, modelsAvailable: string[]): boolean {
  if (toolId === "local_llama" || toolId === "perplexity") return false;
  const registryCount = TOOL_REGISTRY[toolId].models.length;
  return modelsAvailable.length <= Math.min(3, registryCount);
}
