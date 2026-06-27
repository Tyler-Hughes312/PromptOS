import type { LocalLlamaModelId } from "./models";

/** MLC WebLLM model ids used inside the Expo Go WebView runtime. */
export const EXPO_GO_MLC_MODELS: Record<LocalLlamaModelId, string> = {
  "llama-3.2-3b-instruct": "Llama-3.2-3B-Instruct-q4f16_1-MLC",
  "llama-3.2-1b-instruct": "Llama-3.2-1B-Instruct-q4f16_1-MLC",
};
