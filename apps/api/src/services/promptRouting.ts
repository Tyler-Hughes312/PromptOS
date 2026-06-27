import type {
  ClassificationResult,
  Message,
  RouterPreference,
  RoutingBotDecision,
  RoutingDecision,
  ThinkingLevel,
  ToolId,
  WorkspaceDocType,
} from "@promptos/shared";
import type { Response } from "express";
import type { SubscriptionMeta } from "./firestore.js";
import { getApiKey } from "./firestore.js";
import { detectDocumentRequest } from "./documentDetector.js";
import { routeToModel } from "./router.js";
import {
  ROUTING_SYSTEM,
  botDecisionToClassification,
  botDecisionToRouting,
  buildFallbackDecision,
  buildRoutingUserPrompt,
  decideWithCloudBot,
  keywordFallback,
  resolveRouterPreference,
  shouldUseLocalRouting,
} from "./routingBot.js";

export interface ResolvedRoute {
  classification: ClassificationResult;
  routing: RoutingDecision;
  botDecision: RoutingBotDecision;
  docType: WorkspaceDocType | null;
}

function applyThinkingLevel(
  classification: ClassificationResult,
  thinkingLevel: ThinkingLevel,
): ClassificationResult {
  if (
    thinkingLevel === "fast" &&
    !classification.isAgentTask &&
    !classification.requiresBrowsing &&
    !classification.requiresVision &&
    !classification.wantsImageGeneration
  ) {
    return { ...classification, intent: "fast", complexity: "low" };
  }
  if (thinkingLevel === "deep") {
    const complexity =
      classification.complexity === "low"
        ? "medium"
        : classification.complexity === "medium"
          ? "high"
          : "high";
    return { ...classification, complexity };
  }
  return classification;
}

async function pickCloudRouterKey(
  uid: string,
  connected: SubscriptionMeta[],
): Promise<{ toolId: ToolId; model: string; apiKey: string } | null> {
  const order: Array<{ tool: ToolId; model: string }> = [
    { tool: "groq", model: "llama-3.3-70b-versatile" },
    { tool: "openai", model: "gpt-4o-mini" },
    { tool: "anthropic", model: "claude-haiku-4-5" },
    { tool: "gemini", model: "gemini-2.0-flash" },
  ];
  for (const pick of order) {
    const sub = connected.find((c) => c.isActive && c.toolId === pick.tool);
    if (!sub) continue;
    const key = await getApiKey(uid, pick.tool);
    if (key) return { toolId: pick.tool, model: pick.model, apiKey: key };
  }
  return null;
}

export interface ResolveRouteParams {
  uid: string;
  prompt: string;
  conversationHistory?: Message[];
  connected: SubscriptionMeta[];
  thinkingLevel: ThinkingLevel;
  hasUserImages: boolean;
  routerEnabled: boolean;
  routerPreference?: RouterPreference;
  providedDecision?: RoutingBotDecision;
  sendSse: (type: string, data: unknown) => void;
  res: Response;
  conversationId: string;
}

export async function resolveRoute(
  params: ResolveRouteParams,
): Promise<ResolvedRoute | "local_route_sent" | null> {
  const {
    uid,
    prompt,
    conversationHistory,
    connected,
    thinkingLevel,
    hasUserImages,
    routerEnabled,
    routerPreference,
    providedDecision,
    sendSse,
    res,
    conversationId,
  } = params;

  const botInput = {
    prompt,
    conversationHistory,
    connected,
    thinkingLevel,
    hasUserImages,
  };

  let botDecision = providedDecision ?? null;

  if (!botDecision && routerEnabled) {
    const preference = resolveRouterPreference(routerPreference, connected);

    if (shouldUseLocalRouting(preference, connected) && !providedDecision) {
      sendSse("local_route", {
        systemPrompt: ROUTING_SYSTEM,
        userPrompt: buildRoutingUserPrompt(botInput),
        conversationId,
      });
      res.end();
      return "local_route_sent";
    }

    const routerKey = await pickCloudRouterKey(uid, connected);
    if (routerKey) {
      botDecision = await decideWithCloudBot(botInput, routerKey.apiKey, routerKey.toolId, routerKey.model);
    }
  }

  if (botDecision) {
    let classification = botDecisionToClassification(
      botDecision,
      prompt,
      hasUserImages,
      conversationHistory,
    );
    classification = applyThinkingLevel(classification, thinkingLevel);
    const routing = botDecisionToRouting(
      botDecision,
      classification,
      connected,
      thinkingLevel,
      classification.estimatedTokens,
    );
    const docType =
      botDecision.docType ??
      (botDecision.action === "document" ? detectDocumentRequest(prompt)?.docType ?? null : null);
    return { classification, routing, botDecision, docType };
  }

  const fallback = keywordFallback(botInput);
  let classification = applyThinkingLevel(fallback.classification, thinkingLevel);
  const routing = routeToModel(
    classification,
    connected,
    classification.estimatedTokens,
    thinkingLevel,
  );
  const botDecisionBuilt = buildFallbackDecision(
    botInput,
    classification,
    routing,
    fallback.docType,
  );
  classification = botDecisionToClassification(
    botDecisionBuilt,
    prompt,
    hasUserImages,
    conversationHistory,
  );
  classification = applyThinkingLevel(classification, thinkingLevel);

  return {
    classification,
    routing,
    botDecision: botDecisionBuilt,
    docType: fallback.docType,
  };
}

export { applyThinkingLevel };
