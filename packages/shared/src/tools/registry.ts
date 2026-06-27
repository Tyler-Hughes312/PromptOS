import type { ToolId } from "../types/index.js";

export interface ToolDefinition {
  toolId: ToolId;
  name: string;
  models: string[];
  costPer1kInput: number;
  costPer1kOutput: number;
  /** Runs inference on the user's device — no API key or server execution */
  runsOnDevice?: boolean;
}

export const TOOL_REGISTRY: Record<ToolId, ToolDefinition> = {
  openai: {
    toolId: "openai",
    name: "ChatGPT / GPT-4o",
    models: ["gpt-4o", "gpt-4o-mini", "o3-mini", "dall-e-3", "dall-e-2", "gpt-image-1"],
    costPer1kInput: 0.0025,
    costPer1kOutput: 0.01,
  },
  anthropic: {
    toolId: "anthropic",
    name: "Claude",
    models: ["claude-opus-4-5", "claude-sonnet-4-5", "claude-haiku-4-5"],
    costPer1kInput: 0.003,
    costPer1kOutput: 0.015,
  },
  gemini: {
    toolId: "gemini",
    name: "Google Gemini",
    models: ["gemini-2.5-flash-image", "gemini-2.0-flash", "gemini-1.5-pro"],
    costPer1kInput: 0.0001,
    costPer1kOutput: 0.0004,
  },
  perplexity: {
    toolId: "perplexity",
    name: "Perplexity",
    models: ["sonar-pro", "sonar"],
    costPer1kInput: 0.003,
    costPer1kOutput: 0.015,
  },
  groq: {
    toolId: "groq",
    name: "Groq (fast inference)",
    models: ["llama-3.3-70b", "mixtral-8x7b"],
    costPer1kInput: 0.0001,
    costPer1kOutput: 0.0001,
  },
  mistral: {
    toolId: "mistral",
    name: "Mistral",
    models: ["mistral-large", "mistral-small"],
    costPer1kInput: 0.002,
    costPer1kOutput: 0.006,
  },
  xai: {
    toolId: "xai",
    name: "Grok",
    models: ["grok-2", "grok-2-mini"],
    costPer1kInput: 0.002,
    costPer1kOutput: 0.01,
  },
  local_llama: {
    toolId: "local_llama",
    name: "On-Device Llama",
    models: ["llama-3.2-3b-instruct", "llama-3.2-1b-instruct"],
    costPer1kInput: 0,
    costPer1kOutput: 0,
    runsOnDevice: true,
  },
};

export const TOOL_IDS = Object.keys(TOOL_REGISTRY) as ToolId[];

export const LOCAL_TOOL_IDS = TOOL_IDS.filter(
  (id) => TOOL_REGISTRY[id].runsOnDevice === true,
) as ToolId[];

export function isLocalDeviceTool(toolId: ToolId): boolean {
  return TOOL_REGISTRY[toolId]?.runsOnDevice === true;
}
