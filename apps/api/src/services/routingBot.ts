import type {
  ClassificationResult,
  Intent,
  Message,
  RouterPreference,
  RoutingBotDecision,
  RoutingDecision,
  ThinkingLevel,
  ToolId,
  WorkspaceDocType,
} from "@promptos/shared";
import { RoutingBotDecisionSchema } from "@promptos/shared";
import { getRoutableModels } from "@promptos/shared";
import type { SubscriptionMeta } from "./firestore.js";
import { classifyIntent } from "./classifier.js";
import { detectDocumentRequest } from "./documentDetector.js";
import { completeOnce } from "./executor.js";
import { routeToModel } from "./router.js";

export const ROUTING_SYSTEM = `You are PromptOS routing bot. Output ONLY valid JSON, no markdown fences.
Pick the best action and model from the user's CONNECTED tools only.

Actions:
- chat: normal conversation, writing, coding, reasoning
- image_generate: user explicitly wants a NEW image created
- image_analyze: user asks about an existing image (follow-up, describe, what's in it)
- document: user wants a file created (doc, docx, slides, sheet, markdown, pdf)
- agent: autonomous browser task (go to site, fill form, book)
- local_execute: simple chat best handled on-device (only if local_llama connected)

Rules:
- Follow-up questions about a prior image → image_analyze, NOT image_generate
- "make/create/draw an image" → image_generate
- Word doc / .docx → document with docType "docx"
- Google doc → document with docType "doc"
- Never pick tools or models not listed in connected tools`;

export interface RoutingBotInput {
  prompt: string;
  conversationHistory?: Message[];
  connected: SubscriptionMeta[];
  thinkingLevel: ThinkingLevel;
  hasUserImages: boolean;
}

export function buildRoutingUserPrompt(input: RoutingBotInput): string {
  const tools = input.connected
    .filter((c) => c.isActive)
    .map((c) => {
      const models = getRoutableModels(c);
      return `${c.toolId}: [${models.join(", ")}]`;
    })
    .join("\n");

  const history = (input.conversationHistory ?? [])
    .slice(-6)
    .map((m) => `${m.role}: ${m.content.slice(0, 400)}`)
    .join("\n");

  const docHint = detectDocumentRequest(input.prompt);

  return [
    `Connected tools:\n${tools || "(none)"}`,
    history ? `Recent history:\n${history}` : "",
    docHint ? `Document hint: ${docHint.docType}` : "",
    `Has attachments this turn: ${input.hasUserImages}`,
    `User message:\n${input.prompt}`,
    "",
    `Respond with JSON:
{"intent":"conversation|writing|coding|reasoning|search|image|agent|fast","action":"chat|image_generate|image_analyze|document|agent|local_execute","docType":"doc|docx|slides|sheet|markdown|pdf optional","selectedTool":"toolId","selectedModel":"model name","reasoning":"brief","wantsImageGeneration":false,"requiresVision":false}`,
  ]
    .filter(Boolean)
    .join("\n\n");
}

export function parseRoutingDecision(raw: string): RoutingBotDecision | null {
  const match = raw.trim().match(/\{[\s\S]*\}/);
  if (!match) return null;
  try {
    const parsed = JSON.parse(match[0]) as unknown;
    const result = RoutingBotDecisionSchema.safeParse(parsed);
    return result.success ? result.data : null;
  } catch {
    return null;
  }
}

export function validateRoutingDecision(
  decision: RoutingBotDecision,
  connected: SubscriptionMeta[],
): boolean {
  const sub = connected.find((c) => c.isActive && c.toolId === decision.selectedTool);
  if (!sub) return false;
  const models = getRoutableModels(sub);
  return models.includes(decision.selectedModel);
}

export function resolveRouterPreference(
  preference: RouterPreference | undefined,
  connected: SubscriptionMeta[],
): RouterPreference {
  if (preference) return preference;
  const hasLocal = connected.some((c) => c.isActive && c.toolId === "local_llama");
  return hasLocal ? "auto" : "cloud";
}

export function shouldUseLocalRouting(
  preference: RouterPreference,
  connected: SubscriptionMeta[],
): boolean {
  const hasLocal = connected.some((c) => c.isActive && c.toolId === "local_llama");
  if (!hasLocal) return false;
  if (preference === "local") return true;
  if (preference === "auto") return true;
  return false;
}

export function botDecisionToClassification(
  decision: RoutingBotDecision,
  prompt: string,
  hasUserImages: boolean,
  conversationHistory?: Message[],
): ClassificationResult {
  const fallback = classifyIntent(prompt, { hasUserImages, conversationHistory });
  return {
    intent: decision.intent,
    confidence: 0.9,
    complexity: fallback.complexity,
    estimatedTokens: fallback.estimatedTokens,
    requiresBrowsing: decision.intent === "search" || fallback.requiresBrowsing,
    requiresLongContext: fallback.requiresLongContext,
    requiresVision: decision.requiresVision || decision.action === "image_analyze",
    isAgentTask: decision.action === "agent" || decision.intent === "agent",
    wantsImageGeneration: decision.wantsImageGeneration || decision.action === "image_generate",
  };
}

export function botDecisionToRouting(
  decision: RoutingBotDecision,
  classification: ClassificationResult,
  connected: SubscriptionMeta[],
  thinkingLevel: ThinkingLevel,
  estimatedTokens: number,
): RoutingDecision {
  try {
    return routeToModel(classification, connected, estimatedTokens, thinkingLevel, {
      forceTool: decision.selectedTool,
      forceModel: decision.selectedModel,
    });
  } catch {
    return routeToModel(classification, connected, estimatedTokens, thinkingLevel);
  }
}

export async function decideWithCloudBot(
  input: RoutingBotInput,
  apiKey: string,
  toolId: ToolId,
  model: string,
): Promise<RoutingBotDecision | null> {
  const userPrompt = buildRoutingUserPrompt(input);
  try {
    const raw = await completeOnce(toolId, model, apiKey, ROUTING_SYSTEM, userPrompt);
    const decision = parseRoutingDecision(raw);
    if (!decision) return null;
    if (!validateRoutingDecision(decision, input.connected)) return null;
    return decision;
  } catch {
    return null;
  }
}

export function keywordFallback(
  input: RoutingBotInput,
): { classification: ClassificationResult; docType: WorkspaceDocType | null } {
  const classification = classifyIntent(input.prompt, {
    hasUserImages: input.hasUserImages,
    conversationHistory: input.conversationHistory,
  });
  const doc = detectDocumentRequest(input.prompt);
  return { classification, docType: doc?.docType ?? null };
}

export function inferActionFromClassification(
  classification: ClassificationResult,
  docType: WorkspaceDocType | null,
): RoutingBotDecision["action"] {
  if (classification.isAgentTask) return "agent";
  if (classification.wantsImageGeneration && !classification.requiresVision) return "image_generate";
  if (classification.requiresVision) return "image_analyze";
  if (docType) return "document";
  return "chat";
}

export function buildFallbackDecision(
  input: RoutingBotInput,
  classification: ClassificationResult,
  routing: RoutingDecision,
  docType: WorkspaceDocType | null,
): RoutingBotDecision {
  return {
    intent: classification.intent,
    action: inferActionFromClassification(classification, docType),
    docType: docType ?? undefined,
    selectedTool: routing.selectedTool,
    selectedModel: routing.selectedModel,
    reasoning: routing.reasoning,
    wantsImageGeneration: classification.wantsImageGeneration,
    requiresVision: classification.requiresVision,
  };
}
