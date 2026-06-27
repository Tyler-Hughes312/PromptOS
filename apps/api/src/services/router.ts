import type { ClassificationResult, RoutingDecision, ThinkingLevel, ToolId } from "@promptos/shared";
import {
  TOOL_REGISTRY,
  getModelCapabilities,
  modelSupportsImageGen,
  modelSupportsVision,
} from "@promptos/shared";
import type { SubscriptionMeta } from "./firestore.js";
import { getRoutableModels } from "@promptos/shared";
import { NoOwnedToolError } from "../errors.js";
import { estimateCostCents } from "../utils/tokenCounter.js";

type RouteCandidate = { tool: ToolId; model: string };

interface BuildOptions {
  requiresVision?: boolean;
  requiresBrowsing?: boolean;
}

function buildCandidates(
  intent: ClassificationResult["intent"],
  complexity: ClassificationResult["complexity"],
  options: BuildOptions = {},
): RouteCandidate[] {
  if (options.requiresVision) {
    return [
      { tool: "openai", model: "gpt-4o-mini" },
      { tool: "gemini", model: "gemini-2.0-flash" },
      { tool: "openai", model: "gpt-4o" },
      { tool: "anthropic", model: "claude-sonnet-4-5" },
      { tool: "gemini", model: "gemini-1.5-pro" },
      { tool: "xai", model: "grok-2-mini" },
      { tool: "xai", model: "grok-2" },
      { tool: "anthropic", model: "claude-haiku-4-5" },
    ];
  }

  switch (intent) {
    case "writing":
      if (complexity === "high") {
        return [
          { tool: "anthropic", model: "claude-opus-4-5" },
          { tool: "openai", model: "gpt-4o" },
          { tool: "anthropic", model: "claude-sonnet-4-5" },
          { tool: "mistral", model: "mistral-large" },
        ];
      }
      if (complexity === "medium") {
        return [
          { tool: "anthropic", model: "claude-sonnet-4-5" },
          { tool: "openai", model: "gpt-4o-mini" },
          { tool: "gemini", model: "gemini-2.0-flash" },
          { tool: "mistral", model: "mistral-small" },
        ];
      }
      return [
        { tool: "anthropic", model: "claude-haiku-4-5" },
        { tool: "local_llama", model: "llama-3.2-3b-instruct" },
        { tool: "local_llama", model: "llama-3.2-1b-instruct" },
        { tool: "groq", model: "llama-3.3-70b" },
        { tool: "openai", model: "gpt-4o-mini" },
        { tool: "gemini", model: "gemini-2.0-flash" },
        { tool: "xai", model: "grok-2-mini" },
      ];

    case "coding":
      return [
        { tool: "openai", model: "gpt-4o" },
        { tool: "anthropic", model: "claude-sonnet-4-5" },
        { tool: "mistral", model: "mistral-large" },
        { tool: "xai", model: "grok-2" },
        { tool: "openai", model: "gpt-4o-mini" },
        { tool: "groq", model: "llama-3.3-70b" },
      ];

    case "reasoning":
      if (complexity === "high") {
        return [
          { tool: "openai", model: "o3-mini" },
          { tool: "anthropic", model: "claude-opus-4-5" },
          { tool: "anthropic", model: "claude-sonnet-4-5" },
          { tool: "mistral", model: "mistral-large" },
        ];
      }
      return [
        { tool: "anthropic", model: "claude-sonnet-4-5" },
        { tool: "gemini", model: "gemini-1.5-pro" },
        { tool: "openai", model: "gpt-4o-mini" },
        { tool: "mistral", model: "mistral-small" },
      ];

    case "search":
      return [
        { tool: "perplexity", model: "sonar-pro" },
        { tool: "perplexity", model: "sonar" },
        { tool: "gemini", model: "gemini-2.0-flash" },
        { tool: "openai", model: "gpt-4o" },
        { tool: "xai", model: "grok-2" },
      ];

    case "agent":
      return [
        { tool: "anthropic", model: "claude-opus-4-5" },
        { tool: "openai", model: "gpt-4o" },
        { tool: "anthropic", model: "claude-sonnet-4-5" },
        { tool: "xai", model: "grok-2" },
      ];

    case "image":
      return [
        { tool: "openai", model: "dall-e-3" },
        { tool: "openai", model: "gpt-image-1" },
        { tool: "openai", model: "dall-e-2" },
        { tool: "gemini", model: "gemini-2.5-flash-image" },
        { tool: "gemini", model: "gemini-2.0-flash-preview-image-generation" },
      ];

    case "fast":
    case "conversation":
    default:
      return [
        { tool: "local_llama", model: "llama-3.2-3b-instruct" },
        { tool: "local_llama", model: "llama-3.2-1b-instruct" },
        { tool: "groq", model: "llama-3.3-70b" },
        { tool: "openai", model: "gpt-4o-mini" },
        { tool: "gemini", model: "gemini-2.0-flash" },
        { tool: "anthropic", model: "claude-haiku-4-5" },
        { tool: "xai", model: "grok-2-mini" },
        { tool: "mistral", model: "mistral-small" },
      ];
  }
}

function allRoutableCandidates(connected: SubscriptionMeta[]): RouteCandidate[] {
  const active = connected.filter((c) => c.isActive);
  const expanded: RouteCandidate[] = [];
  for (const sub of active) {
    for (const model of getRoutableModels(sub)) {
      expanded.push({ tool: sub.toolId, model });
    }
  }
  return expanded;
}

function expandConnectedCandidates(
  candidates: RouteCandidate[],
  connected: SubscriptionMeta[],
): RouteCandidate[] {
  const active = connected.filter((c) => c.isActive);
  const connectedIds = new Set(active.map((c) => c.toolId));
  const pool = [...candidates, ...allRoutableCandidates(connected)];
  const seen = new Set<string>();
  const expanded: RouteCandidate[] = [];

  for (const c of pool) {
    if (!connectedIds.has(c.tool)) continue;
    const sub = active.find((s) => s.toolId === c.tool);
    if (!sub) continue;
    const routable = getRoutableModels(sub);
    if (!routable.includes(c.model)) continue;
    const key = `${c.tool}:${c.model}`;
    if (seen.has(key)) continue;
    seen.add(key);
    expanded.push(c);
  }

  return expanded;
}

function filterByCapabilities(
  candidates: RouteCandidate[],
  classification: ClassificationResult,
): RouteCandidate[] {
  return candidates.filter((c) => {
    if (classification.requiresVision && !modelSupportsVision(c.tool, c.model)) return false;
    if (classification.intent === "image" && !modelSupportsImageGen(c.tool, c.model)) {
      const caps = getModelCapabilities(c.tool, c.model);
      if (!caps.imageGen) return false;
    }
    return true;
  });
}

function scoreCandidate(
  candidate: RouteCandidate,
  thinkingLevel: ThinkingLevel,
  estimatedInputTokens: number,
  estimatedOutputTokens: number,
  classification?: ClassificationResult,
): { score: number; cost: number } {
  const toolDef = TOOL_REGISTRY[candidate.tool];
  const caps = getModelCapabilities(candidate.tool, candidate.model);
  const cost = estimateCostCents(
    estimatedInputTokens,
    estimatedOutputTokens,
    toolDef.costPer1kInput,
    toolDef.costPer1kOutput,
  );

  let score: number;
  switch (thinkingLevel) {
    case "fast":
      score = 100 - cost - caps.tier * 2;
      break;
    case "deep":
      score = caps.tier * 20 + (caps.reasoning ? 10 : 0) - cost * 0.1;
      break;
    case "balanced":
    default:
      score = caps.tier * 8 - cost * 0.5;
      break;
  }

  if (classification?.intent === "image" && caps.imageGen) {
    score += 1000;
  }

  return { score, cost };
}

function pickBestConnected(
  candidates: RouteCandidate[],
  connected: SubscriptionMeta[],
  thinkingLevel: ThinkingLevel,
  classification: ClassificationResult,
  estimatedInputTokens: number,
): { selected: RouteCandidate; alternatives: Array<{ tool: ToolId; model: string; estimatedCost: number }> } | null {
  let expanded = expandConnectedCandidates(candidates, connected);
  if (expanded.length === 0) return null;

  expanded = filterByCapabilities(expanded, classification);
  if (expanded.length === 0) return null;

  if (classification.requiresBrowsing) {
    const browsing = expanded.filter((c) => getModelCapabilities(c.tool, c.model).browsing);
    if (browsing.length > 0) expanded = browsing;
  }

  const visionSurcharge = classification.requiresVision ? 500 * (classification.estimatedTokens > 0 ? 1 : 1) : 0;
  const inputTokens = estimatedInputTokens + visionSurcharge;
  const outputTokens = Math.min(500, estimatedInputTokens);

  const scored = expanded.map((c) => {
    const { score, cost } = scoreCandidate(
      c,
      thinkingLevel,
      inputTokens,
      outputTokens,
      classification,
    );
    return { candidate: c, score, cost };
  });

  scored.sort((a, b) => b.score - a.score);
  const selected = scored[0]!.candidate;

  const alternatives = scored
    .slice(1, 4)
    .map(({ candidate, cost }) => ({
      tool: candidate.tool,
      model: candidate.model,
      estimatedCost: cost,
    }));

  return { selected, alternatives };
}

const REASONING: Record<string, string> = {
  writing: "Writing task — selected for language quality",
  coding: "Code task — prioritizing strongest coding model",
  reasoning: "Complex reasoning — using high-capability model",
  search: "Research task — routing to web-aware model",
  agent: "Agent task — using most capable model for planning",
  conversation: "General chat — optimizing for speed and cost",
  fast: "Simple query — using fastest available model (on-device when connected)",
  image: "Image generation — routing to your connected image model",
  audio: "Audio generation is not supported yet — try a text or image request instead",
  video: "Video generation is not supported yet — try a text or image request instead",
};

export function isUnsupportedMediaIntent(intent: string): boolean {
  return intent === "audio" || intent === "video";
}

const THINKING_LABELS: Record<ThinkingLevel, string> = {
  fast: "Fast mode — minimizing cost among capable connected models",
  balanced: "Balanced mode — best fit from your connected tools",
  deep: "Deep mode — prioritizing highest-capability connected models",
};

export function routeToModel(
  classification: ClassificationResult,
  connected: SubscriptionMeta[],
  estimatedInputTokens: number,
  thinkingLevel: ThinkingLevel = "balanced",
  overrides?: { forceTool?: ToolId; forceModel?: string },
): RoutingDecision {
  if (overrides?.forceTool && overrides.forceModel) {
    const sub = connected.find((c) => c.isActive && c.toolId === overrides.forceTool);
    if (sub && getRoutableModels(sub).includes(overrides.forceModel)) {
      const toolDef = TOOL_REGISTRY[overrides.forceTool];
      const visionSurcharge = classification.requiresVision ? 500 : 0;
      const inputTokens = estimatedInputTokens + visionSurcharge;
      const estimatedOutputTokens = Math.min(500, estimatedInputTokens);
      const estimatedCost = estimateCostCents(
        inputTokens,
        estimatedOutputTokens,
        toolDef.costPer1kInput,
        toolDef.costPer1kOutput,
      );
      return {
        selectedTool: overrides.forceTool,
        selectedModel: overrides.forceModel,
        reasoning: "Routing bot selection",
        thinkingLevel,
        estimatedCost,
        alternatives: [],
        tokenBudget: inputTokens + estimatedOutputTokens,
      };
    }
  }

  const candidates = buildCandidates(classification.intent, classification.complexity, {
    requiresVision: classification.requiresVision,
    requiresBrowsing: classification.requiresBrowsing,
  });

  const result = pickBestConnected(
    candidates,
    connected,
    thinkingLevel,
    classification,
    estimatedInputTokens,
  );

  if (!result) {
    throw new NoOwnedToolError(classification.intent);
  }

  const { selected, alternatives } = result;
  const toolDef = TOOL_REGISTRY[selected.tool];
  const visionSurcharge = classification.requiresVision ? 500 : 0;
  const inputTokens = estimatedInputTokens + visionSurcharge;
  const estimatedOutputTokens = Math.min(500, estimatedInputTokens);
  const estimatedCost = estimateCostCents(
    inputTokens,
    estimatedOutputTokens,
    toolDef.costPer1kInput,
    toolDef.costPer1kOutput,
  );

  let reasoning = REASONING[classification.intent] ?? "Best match from your connected tools";
  if (classification.requiresVision) {
    reasoning = "Vision task — routing to image-capable model among your connected tools";
  }
  reasoning = `${THINKING_LABELS[thinkingLevel]}. ${reasoning}`;

  return {
    selectedTool: selected.tool,
    selectedModel: selected.model,
    reasoning,
    thinkingLevel,
    estimatedCost,
    alternatives,
    tokenBudget: inputTokens + 2000,
  };
}

export function getFallbackRoute(
  current: RoutingDecision,
  connected: SubscriptionMeta[],
  classification: ClassificationResult,
  thinkingLevel: ThinkingLevel = "balanced",
): RoutingDecision | null {
  const candidates = buildCandidates(classification.intent, classification.complexity, {
    requiresVision: classification.requiresVision,
    requiresBrowsing: classification.requiresBrowsing,
  });
  const remaining = candidates.filter(
    (c) => c.tool !== current.selectedTool || c.model !== current.selectedModel,
  );
  const result = pickBestConnected(
    remaining,
    connected,
    thinkingLevel,
    classification,
    classification.estimatedTokens,
  );
  if (!result) return null;

  const toolDef = TOOL_REGISTRY[result.selected.tool];
  return {
    selectedTool: result.selected.tool,
    selectedModel: result.selected.model,
    reasoning: "Fallback after primary model failed",
    thinkingLevel,
    estimatedCost: estimateCostCents(500, 500, toolDef.costPer1kInput, toolDef.costPer1kOutput),
    alternatives: result.alternatives,
    tokenBudget: 2500,
  };
}
