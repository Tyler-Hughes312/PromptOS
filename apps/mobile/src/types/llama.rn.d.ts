declare module "llama.rn" {
  export function initLlama(params: {
    model: string;
    use_mlock?: boolean;
    n_ctx?: number;
    n_gpu_layers?: number;
  }): Promise<{
    completion: (
      params: {
        messages: Array<{ role: string; content: string }>;
        n_predict?: number;
        stop?: string[];
      },
      onToken?: (data: { token: string }) => void,
    ) => Promise<{ text: string; timings?: { prompt_n?: number; predicted_n?: number } }>;
    release: () => Promise<void>;
  }>;

  export function loadLlamaModelInfo(modelPath: string): Promise<unknown>;
}
