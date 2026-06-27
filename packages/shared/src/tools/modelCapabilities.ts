import type { ToolId } from "../types/index.js";

export interface ModelCapabilities {
  /** 1 = cheapest/fastest, 5 = most capable */
  tier: number;
  vision?: boolean;
  reasoning?: boolean;
  imageGen?: boolean;
  browsing?: boolean;
}

/** Per-model capability metadata used by the router for scoring. */
export const MODEL_CAPABILITIES: Record<ToolId, Record<string, ModelCapabilities>> = {
  openai: {
    "gpt-4o": { tier: 4, vision: true, reasoning: true },
    "gpt-4o-mini": { tier: 2, vision: true },
    "o3-mini": { tier: 5, vision: true, reasoning: true },
    "dall-e-3": { tier: 4, imageGen: true },
    "dall-e-2": { tier: 3, imageGen: true },
    "gpt-image-1": { tier: 4, imageGen: true },
  },
  anthropic: {
    "claude-opus-4-5": { tier: 5, vision: true, reasoning: true },
    "claude-sonnet-4-5": { tier: 4, vision: true, reasoning: true },
    "claude-haiku-4-5": { tier: 2, vision: true },
  },
  gemini: {
    "gemini-2.5-flash-image": { tier: 3, vision: true, imageGen: true },
    "gemini-2.0-flash": { tier: 2, vision: true },
    "gemini-1.5-pro": { tier: 4, vision: true, reasoning: true },
  },
  perplexity: {
    "sonar-pro": { tier: 4, browsing: true, reasoning: true },
    sonar: { tier: 3, browsing: true },
  },
  groq: {
    "llama-3.3-70b": { tier: 2 },
    "mixtral-8x7b": { tier: 1 },
  },
  mistral: {
    "mistral-large": { tier: 4, reasoning: true },
    "mistral-small": { tier: 2 },
  },
  xai: {
    "grok-2": { tier: 4, vision: true, reasoning: true },
    "grok-2-mini": { tier: 2, vision: true },
  },
  local_llama: {
    "llama-3.2-3b-instruct": { tier: 1 },
    "llama-3.2-1b-instruct": { tier: 1 },
  },
};

function inferModelCapabilities(model: string): ModelCapabilities {
  const lower = model.toLowerCase();
  let tier = 2;

  if (
    lower.includes("opus") ||
    lower.includes("o3") ||
    lower.includes("o1") ||
    lower.includes("large") ||
    lower.includes("-pro") ||
    lower.endsWith("pro")
  ) {
    tier = 4;
  } else if (
    lower.includes("mini") ||
    lower.includes("haiku") ||
    lower.includes("small") ||
    lower.includes("1b") ||
    lower.includes("3b") ||
    lower.includes("flash-lite")
  ) {
    tier = 1;
  } else if (lower.includes("sonnet") || lower.includes("flash") || lower.includes("70b")) {
    tier = 3;
  }

  const vision =
    lower.includes("4o") ||
    lower.includes("vision") ||
    lower.includes("gemini") ||
    lower.includes("claude") ||
    lower.includes("grok");
  const reasoning =
    lower.includes("o3") ||
    lower.includes("o1") ||
    lower.includes("opus") ||
    lower.includes("reason") ||
    lower.includes("sonar-pro");
  const imageGen =
    lower.includes("image") ||
    lower.includes("dall") ||
    lower.startsWith("gpt-image");
  const browsing = lower.includes("sonar") || lower.includes("perplexity");

  return {
    tier,
    ...(vision ? { vision: true } : {}),
    ...(reasoning ? { reasoning: true } : {}),
    ...(imageGen ? { imageGen: true } : {}),
    ...(browsing ? { browsing: true } : {}),
  };
}

export function getModelCapabilities(toolId: ToolId, model: string): ModelCapabilities {
  return MODEL_CAPABILITIES[toolId]?.[model] ?? inferModelCapabilities(model);
}

export function modelSupportsVision(toolId: ToolId, model: string): boolean {
  return getModelCapabilities(toolId, model).vision === true;
}

export function modelSupportsImageGen(toolId: ToolId, model: string): boolean {
  return getModelCapabilities(toolId, model).imageGen === true;
}
