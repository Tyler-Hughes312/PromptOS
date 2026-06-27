import { Router } from "express";
import type { Response } from "express";
import { RoutePromptSchema, TOOL_REGISTRY, isLocalDeviceTool } from "@promptos/shared";
import type { ClassificationResult, RoutingDecision, ThinkingLevel, WorkspaceDocType } from "@promptos/shared";
import { modelSupportsImageGen } from "@promptos/shared";
import { optimizePrompt } from "../services/optimizer.js";
import { generateImage, generateOpenAiImage, streamCompletion } from "../services/executor.js";
import { resolveRoute } from "../services/promptRouting.js";
import { getFallbackRoute, isUnsupportedMediaIntent } from "../services/router.js";
import {
  getApiKey,
  getConnectedTools,
  listSkills,
  logPromptHistory,
  logUsageEvent,
} from "../services/firestore.js";
import {
  appendConversationMessages,
  buildStoredMessages,
  ensureConversation,
} from "../services/conversations.js";
import { getUserProfile } from "../services/users.js";
import { formatSkillsForPrompt, matchSkills } from "../services/skillMatcher.js";
import { detectSkillCreationIntent, generateAndSaveSkill, isExplicitSkillCreationRequest, skillSourceForPrompt } from "../services/skillCreator.js";
import { detectDocumentRequest } from "../services/documentDetector.js";
import { generateDocument } from "../services/documentGenerator.js";
import { estimateCost } from "../utils/tokenCounter.js";
import { AppError } from "../errors.js";

const DOC_TYPE_LABELS: Record<WorkspaceDocType, string> = {
  doc: "Google Doc",
  docx: "Word document",
  slides: "presentation",
  sheet: "spreadsheet",
  markdown: "Markdown document",
  pdf: "PDF",
};

export const promptRouter = Router();

const IMAGE_COST_USD = 0.039;

function resolveThinkingLevel(input: {
  thinkingLevel?: ThinkingLevel;
  preferSpeed?: boolean;
}): ThinkingLevel {
  if (input.thinkingLevel) return input.thinkingLevel;
  if (input.preferSpeed) return "fast";
  return "balanced";
}

function sendSse(res: Response, type: string, data: unknown): void {
  res.write(`data: ${JSON.stringify({ type, data })}\n\n`);
}

async function recordCompletion(
  uid: string,
  params: {
    prompt: string;
    intent: string;
    routing: RoutingDecision;
    inputTokens: number;
    outputTokens: number;
    costUSD: number;
    startTime: number;
    docType?: string;
  },
): Promise<void> {
  const { prompt, intent, routing, inputTokens, outputTokens, costUSD, startTime, docType } = params;

  await logUsageEvent(uid, {
    toolId: routing.selectedTool,
    model: routing.selectedModel,
    inputTokens,
    outputTokens,
    costUSD,
  });

  await logPromptHistory(uid, {
    prompt: prompt.slice(0, 500),
    intent,
    ...(docType ? { docType } : {}),
    selectedTool: routing.selectedTool,
    selectedModel: routing.selectedModel,
    inputTokens,
    outputTokens,
    estimatedCostUSD: routing.estimatedCost / 100,
    actualCostUSD: costUSD,
    latencyMs: Date.now() - startTime,
  });
}

async function persistTurn(
  uid: string,
  conversationId: string,
  params: {
    userContent: string;
    assistantContent: string;
    hasImage?: boolean;
    assistantImageMimeType?: string;
    assistantImageData?: string;
    costUSD?: number;
    error?: string;
    workspaceLink?: import("@promptos/shared").WorkspaceLink;
    routing?: RoutingDecision | null;
  },
): Promise<void> {
  try {
    const now = new Date().toISOString();
    const messages = buildStoredMessages({
      userMessageId: crypto.randomUUID(),
      userContent: params.userContent,
      userTimestamp: now,
      hasImage: params.hasImage ?? false,
      assistantMessageId: crypto.randomUUID(),
      assistantContent: params.assistantContent,
      assistantTimestamp: now,
      costUSD: params.costUSD,
      error: params.error,
      workspaceLink: params.workspaceLink ?? null,
      routing: params.routing ?? null,
      assistantImageMimeType: params.assistantImageMimeType,
      assistantImageData: params.assistantImageData,
    });
    await appendConversationMessages(uid, conversationId, messages);
  } catch (err) {
    console.error("Failed to persist conversation turn:", err);
  }
}

function sendDone(
  res: Response,
  data: {
    usage: { inputTokens: number; outputTokens: number };
    costUSD: number;
    latencyMs: number;
    fullLength?: number;
    conversationId: string;
  },
): void {
  sendSse(res, "done", data);
}

promptRouter.post("/", async (req, res) => {
  const body = RoutePromptSchema.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: "Invalid request", code: "validation_error" });
    return;
  }

  const uid = req.user!.uid;
  const {
    prompt,
    conversationId: bodyConversationId,
    conversationHistory,
    preferSpeed,
    thinkingLevel: bodyThinkingLevel,
    attachments,
    routingDecision: bodyRoutingDecision,
  } = body.data;
  const thinkingLevel = resolveThinkingLevel({ thinkingLevel: bodyThinkingLevel, preferSpeed });
  const userAttachments = attachments ?? [];

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.flushHeaders();

  try {
    const profile = await getUserProfile(uid);
    const userSystemInstructions = profile?.systemInstructions;
    const conversationId = await ensureConversation(uid, bodyConversationId, prompt);

    const connected = await getConnectedTools(uid);
    if (connected.length === 0) {
      sendSse(res, "error", { message: "Connect at least one AI tool first", code: "no_tools" });
      res.end();
      return;
    }

    let classification: ClassificationResult;
    let routing: RoutingDecision;
    let resolvedDocType: WorkspaceDocType | null = null;

    const routeResult = await resolveRoute({
      uid,
      prompt,
      conversationHistory,
      connected,
      thinkingLevel,
      hasUserImages: userAttachments.length > 0,
      routerEnabled: profile?.routerEnabled !== false,
      routerPreference: profile?.routerPreference,
      providedDecision: bodyRoutingDecision,
      sendSse: (type, data) => sendSse(res, type, data),
      res,
      conversationId,
    });

    if (!routeResult || routeResult === "local_route_sent") {
      return;
    }

    classification = routeResult.classification;
    routing = routeResult.routing;
    resolvedDocType = routeResult.docType;

    const startTime = Date.now();

    sendSse(res, "routing", {
      classification,
      routing,
      thinkingLevel,
      conversationId,
      routingReason: routeResult.botDecision.reasoning,
    });

    if (isUnsupportedMediaIntent(classification.intent)) {
      const mediaMessage =
        classification.intent === "audio"
          ? "Audio generation isn't available yet in PromptOS. Try asking for text, images, or documents instead."
          : "Video generation isn't available yet in PromptOS. Try asking for text, images, or documents instead.";

      sendSse(res, "token", { token: mediaMessage });
      sendDone(res, {
        usage: { inputTokens: classification.estimatedTokens, outputTokens: 0 },
        costUSD: 0,
        latencyMs: Date.now() - startTime,
        fullLength: mediaMessage.length,
        conversationId,
      });

      await persistTurn(uid, conversationId, {
        userContent: prompt,
        assistantContent: mediaMessage,
        hasImage: userAttachments.length > 0,
        costUSD: 0,
        routing,
      });

      res.end();
      return;
    }

    const allSkills = await listSkills(uid);
    const matchedSkills = matchSkills(prompt, allSkills);
    if (matchedSkills.length > 0) {
      sendSse(res, "skills", {
        matched: matchedSkills.map((m) => ({
          id: m.skill.id,
          name: m.skill.name,
          source: m.skill.source,
        })),
      });
    }
    const skillContext = formatSkillsForPrompt(matchedSkills);

    const isInfoSearchOnly =
      classification.intent === "search" &&
      !classification.isAgentTask &&
      routeResult.botDecision.action !== "agent";

    const isPureAgentTask =
      !isInfoSearchOnly &&
      !classification.wantsImageGeneration &&
      !(resolvedDocType || routeResult.botDecision.action === "document") &&
      (routeResult.botDecision.action === "agent" || classification.isAgentTask);

    if (isPureAgentTask) {
      sendSse(res, "agent_suggest", {
        goal: prompt,
        classification,
        suggestedTool: routing.selectedTool,
      });
      sendSse(res, "token", {
        token: "This looks like a browser task — tap below to plan a mission.\n\n",
      });

      const agentSummary = "This looks like a browser task — tap below to plan a mission.";
      sendDone(res, {
        usage: { inputTokens: classification.estimatedTokens, outputTokens: 0 },
        costUSD: 0,
        latencyMs: Date.now() - startTime,
        fullLength: agentSummary.length,
        conversationId,
      });

      await persistTurn(uid, conversationId, {
        userContent: prompt,
        assistantContent: agentSummary,
        hasImage: userAttachments.length > 0,
        costUSD: 0,
        routing,
      });

      res.end();
      return;
    }

    if (isLocalDeviceTool(routing.selectedTool)) {
      if (userAttachments.length > 0) {
        sendSse(res, "error", {
          message: "On-device Llama cannot analyze images. Connect a vision-capable cloud provider.",
          code: "no_vision_provider",
        });
        res.end();
        return;
      }

      if (classification.wantsImageGeneration) {
        sendSse(res, "error", {
          message: "On-device Llama cannot generate images. Connect a cloud provider for image tasks.",
          code: "no_image_provider",
        });
        res.end();
        return;
      }

      if (resolvedDocType || routeResult.botDecision.action === "document") {
        sendSse(res, "error", {
          message: "Document creation requires a cloud provider with Google Workspace access.",
          code: "local_unsupported",
        });
        res.end();
        return;
      }

      const optimized = optimizePrompt(
        prompt,
        classification.intent,
        conversationHistory,
        skillContext,
        userSystemInstructions,
      );
      sendSse(res, "local_execute", {
        model: routing.selectedModel,
        systemPrompt: optimized.systemPrompt,
        userPrompt: optimized.userPrompt,
        conversationHistory: conversationHistory ?? [],
        conversationId,
      });
      res.end();
      return;
    }

    const apiKey = await getApiKey(uid, routing.selectedTool);
    if (!apiKey) {
      sendSse(res, "error", { message: "API key not found", code: "no_key" });
      res.end();
      return;
    }

    if (isExplicitSkillCreationRequest(prompt)) {
      sendSse(res, "token", { token: "Creating your skill…\n\n" });

      try {
        const created = await generateAndSaveSkill(
          uid,
          prompt,
          undefined,
          routing.selectedTool,
          routing.selectedModel,
          apiKey,
          "user",
        );

        if (!created) {
          sendSse(res, "error", {
            message: "Could not generate skill — try describing the behavior more specifically.",
            code: "skill_failed",
          });
          res.end();
          return;
        }

        const summary = `Created skill **${created.name}**: ${created.description}\n\nIt's saved in **Tools → Skills** and will apply automatically when relevant.\n\n`;
        sendSse(res, "skill_created", { skill: created });
        sendSse(res, "token", { token: summary });

        const skillCostUSD = routing.estimatedCost / 100;
        await recordCompletion(uid, {
          prompt,
          intent: "writing",
          routing,
          inputTokens: classification.estimatedTokens,
          outputTokens: 0,
          costUSD: skillCostUSD,
          startTime,
        });

        sendDone(res, {
          usage: { inputTokens: classification.estimatedTokens, outputTokens: 0 },
          costUSD: skillCostUSD,
          latencyMs: Date.now() - startTime,
          fullLength: summary.length,
          conversationId,
        });

        await persistTurn(uid, conversationId, {
          userContent: prompt,
          assistantContent: summary,
          hasImage: userAttachments.length > 0,
          costUSD: skillCostUSD,
          routing,
        });
      } catch (err) {
        sendSse(res, "error", {
          message: err instanceof Error ? err.message : "Skill creation failed",
          code: "skill_failed",
        });
      }
      res.end();
      return;
    }

    const docRequest =
      resolvedDocType && routeResult.botDecision.action !== "image_generate"
        ? { docType: resolvedDocType, confidence: 0.9 }
        : routeResult.botDecision.action === "document" && resolvedDocType
          ? { docType: resolvedDocType, confidence: 0.9 }
          : null;

    if (docRequest && !classification.wantsImageGeneration) {
      sendSse(res, "token", {
        token: `Creating your ${DOC_TYPE_LABELS[docRequest.docType]}…\n\n`,
      });

      try {
        const { workspaceLink, summary } = await generateDocument(
          uid,
          prompt,
          docRequest.docType,
          routing.selectedTool,
          routing.selectedModel,
          apiKey,
        );

        sendSse(res, "workspace_link", { link: workspaceLink });
        sendSse(res, "token", { token: summary });

        const docCostUSD = routing.estimatedCost / 100;
        await recordCompletion(uid, {
          prompt,
          intent: "writing",
          routing,
          inputTokens: classification.estimatedTokens,
          outputTokens: 0,
          costUSD: docCostUSD,
          startTime,
          docType: docRequest.docType,
        });

        sendSse(res, "done", {
          usage: { inputTokens: classification.estimatedTokens, outputTokens: 0 },
          costUSD: docCostUSD,
          latencyMs: Date.now() - startTime,
          fullLength: summary.length,
          conversationId,
        });

        await persistTurn(uid, conversationId, {
          userContent: prompt,
          assistantContent: summary,
          hasImage: userAttachments.length > 0,
          costUSD: docCostUSD,
          workspaceLink,
          routing,
        });
      } catch (err) {
        sendSse(res, "error", {
          message: err instanceof Error ? err.message : "Document generation failed",
          code: "document_failed",
        });
      }
      res.end();
      return;
    }

    if (classification.wantsImageGeneration && !classification.requiresVision) {
      if (!modelSupportsImageGen(routing.selectedTool, routing.selectedModel)) {
        sendSse(res, "error", {
          message:
            "Connect OpenAI (DALL·E) or Google Gemini with an image model enabled for image generation.",
          code: "no_image_provider",
        });
        res.end();
        return;
      }

      sendSse(res, "token", { token: "Creating your image…\n\n" });

      try {
        const result =
          routing.selectedTool === "openai"
            ? await generateOpenAiImage(apiKey, prompt, routing.selectedModel)
            : await generateImage(apiKey, prompt, routing.selectedModel);

        if (result.text) {
          sendSse(res, "token", { token: result.text + "\n\n" });
        } else {
          sendSse(res, "token", { token: "Here's your image — use Open, Save, or Share below.\n\n" });
        }
        sendSse(res, "image", {
          imageBase64: result.imageBase64,
          mimeType: result.mimeType,
        });

        await recordCompletion(uid, {
          prompt,
          intent: "image",
          routing,
          inputTokens: classification.estimatedTokens,
          outputTokens: result.outputTokens,
          costUSD: IMAGE_COST_USD,
          startTime,
        });

        sendSse(res, "done", {
          usage: { inputTokens: classification.estimatedTokens, outputTokens: result.outputTokens },
          costUSD: IMAGE_COST_USD,
          latencyMs: Date.now() - startTime,
          fullLength: 0,
          conversationId,
        });

        await persistTurn(uid, conversationId, {
          userContent: prompt,
          assistantContent: result.text ?? "Generated image",
          hasImage: false,
          assistantImageMimeType: result.mimeType,
          assistantImageData: result.imageBase64.slice(0, 2_800_000),
          costUSD: IMAGE_COST_USD,
          routing,
        });
      } catch (err) {
        sendSse(res, "error", {
          message: err instanceof Error ? err.message : "Image generation failed",
          code: "image_failed",
        });
      }
      res.end();
      return;
    }

    const optimized = optimizePrompt(
      prompt,
      classification.intent,
      conversationHistory,
      skillContext,
      userSystemInstructions,
    );
    let fullResponse = "";

    const maybeCreateSkill = async () => {
      if (!detectSkillCreationIntent(prompt)) return;
      try {
        const created = await generateAndSaveSkill(
          uid,
          prompt,
          fullResponse || undefined,
          routing.selectedTool,
          routing.selectedModel,
          apiKey,
          skillSourceForPrompt(prompt),
        );
        if (created) {
          sendSse(res, "skill_created", { skill: created });
          sendSse(res, "token", {
            token: `\n\n✓ Skill **${created.name}** saved to Tools → Skills.\n\n`,
          });
        }
      } catch {
        // non-blocking — skill creation is best-effort
      }
    };

    await new Promise<void>((resolve) => {
      const streamOptions = {
        attachments: userAttachments.length > 0 ? userAttachments : undefined,
        thinkingLevel,
        conversationHistory,
      };

      streamCompletion(
        routing.selectedTool,
        routing.selectedModel,
        apiKey,
        optimized.systemPrompt,
        optimized.userPrompt,
        {
          onToken: (token) => {
            fullResponse += token;
            sendSse(res, "token", { token });
          },
          onDone: async (usage) => {
            const toolDef = TOOL_REGISTRY[routing.selectedTool];
            const costUSD = estimateCost(
              usage.inputTokens,
              usage.outputTokens,
              toolDef.costPer1kInput,
              toolDef.costPer1kOutput,
            );

            await recordCompletion(uid, {
              prompt,
              intent: classification.intent,
              routing,
              inputTokens: usage.inputTokens,
              outputTokens: usage.outputTokens,
              costUSD,
              startTime,
            });

            await maybeCreateSkill();

            sendDone(res, {
              usage,
              costUSD,
              latencyMs: Date.now() - startTime,
              fullLength: fullResponse.length,
              conversationId,
            });

            await persistTurn(uid, conversationId, {
              userContent: prompt,
              assistantContent: fullResponse,
              hasImage: userAttachments.length > 0,
              costUSD,
              routing,
            });
            resolve();
          },
          onError: async (err) => {
            const fallback = getFallbackRoute(routing, connected, classification, thinkingLevel);
            if (fallback) {
              routing = fallback;
              sendSse(res, "routing", {
                classification,
                routing,
                fallback: true,
                thinkingLevel,
                conversationId,
              });
              const fallbackKey = await getApiKey(uid, routing.selectedTool);
              if (fallbackKey) {
                streamCompletion(
                  routing.selectedTool,
                  routing.selectedModel,
                  fallbackKey,
                  optimized.systemPrompt,
                  optimized.userPrompt,
                  {
                    onToken: (token) => {
                      fullResponse += token;
                      sendSse(res, "token", { token });
                    },
                    onDone: async (usage) => {
                      const toolDef = TOOL_REGISTRY[routing.selectedTool];
                      const costUSD = estimateCost(
                        usage.inputTokens,
                        usage.outputTokens,
                        toolDef.costPer1kInput,
                        toolDef.costPer1kOutput,
                      );

                      await recordCompletion(uid, {
                        prompt,
                        intent: classification.intent,
                        routing,
                        inputTokens: usage.inputTokens,
                        outputTokens: usage.outputTokens,
                        costUSD,
                        startTime,
                      });

                      sendDone(res, {
                        usage,
                        costUSD,
                        latencyMs: Date.now() - startTime,
                        fullLength: fullResponse.length,
                        conversationId,
                      });

                      await persistTurn(uid, conversationId, {
                        userContent: prompt,
                        assistantContent: fullResponse,
                        hasImage: userAttachments.length > 0,
                        costUSD,
                        routing,
                      });
                      resolve();
                    },
                    onError: (e) => {
                      sendSse(res, "error", { message: e.message, code: "execution_failed" });
                      resolve();
                    },
                  },
                  streamOptions,
                );
                return;
              }
            }
            sendSse(res, "error", { message: err.message, code: "execution_failed" });
            resolve();
          },
        },
        streamOptions,
      );
    });

    res.end();
  } catch (err) {
    if (err instanceof AppError) {
      sendSse(res, "error", { message: err.message, code: err.code });
    } else {
      sendSse(res, "error", { message: err instanceof Error ? err.message : "Unknown error" });
    }
    res.end();
  }
});
