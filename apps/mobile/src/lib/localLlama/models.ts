export type LocalLlamaModelId = "llama-3.2-3b-instruct" | "llama-3.2-1b-instruct";

export interface LocalLlamaModelSpec {
  id: LocalLlamaModelId;
  label: string;
  filename: string;
  downloadUrl: string;
  sizeLabel: string;
  recommendedRamGb: number;
}

export const LOCAL_LLAMA_MODELS: Record<LocalLlamaModelId, LocalLlamaModelSpec> = {
  "llama-3.2-3b-instruct": {
    id: "llama-3.2-3b-instruct",
    label: "Llama 3.2 3B (recommended)",
    filename: "Llama-3.2-3B-Instruct-Q4_K_M.gguf",
    downloadUrl:
      "https://huggingface.co/bartowski/Llama-3.2-3B-Instruct-GGUF/resolve/main/Llama-3.2-3B-Instruct-Q4_K_M.gguf",
    sizeLabel: "~2 GB",
    recommendedRamGb: 8,
  },
  "llama-3.2-1b-instruct": {
    id: "llama-3.2-1b-instruct",
    label: "Llama 3.2 1B (faster, less RAM)",
    filename: "Llama-3.2-1B-Instruct-Q4_K_M.gguf",
    downloadUrl:
      "https://huggingface.co/bartowski/Llama-3.2-1B-Instruct-GGUF/resolve/main/Llama-3.2-1B-Instruct-Q4_K_M.gguf",
    sizeLabel: "~800 MB",
    recommendedRamGb: 6,
  },
};

export const DEFAULT_LOCAL_MODEL: LocalLlamaModelId = "llama-3.2-3b-instruct";

export const LLAMA_STOP_WORDS = [
  "</s>",
  "<|end|>",
  "<|eot_id|>",
  "<|end_of_text|>",
  "<|im_end|>",
  "<|EOT|>",
  "<|END_OF_TURN_TOKEN|>",
  "<|end_of_turn|>",
  "<|endoftext|>",
];
