import { Platform } from "react-native";
import { isExpoGo, isLocalLlamaPlatformSupported } from "./runtime";

type LlamaContext = {
  completion: (
    params: {
      messages: Array<{ role: string; content: string }>;
      n_predict?: number;
      stop?: string[];
    },
    onToken?: (data: { token: string }) => void,
  ) => Promise<{ text: string; timings?: { prompt_n?: number; predicted_n?: number } }>;
  release: () => Promise<void>;
};

type InitLlama = (params: {
  model: string;
  use_mlock?: boolean;
  n_ctx?: number;
  n_gpu_layers?: number;
}) => Promise<LlamaContext>;

let initLlamaFn: InitLlama | null | undefined;

/** Lazy-load llama.rn — only in custom native builds, never in Expo Go. */
export function getInitLlama(): InitLlama | null {
  if (initLlamaFn !== undefined) return initLlamaFn;
  if (Platform.OS === "web" || isExpoGo()) {
    initLlamaFn = null;
    return null;
  }
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mod = require("llama.rn") as { initLlama: InitLlama };
    initLlamaFn = mod.initLlama;
  } catch {
    initLlamaFn = null;
  }
  return initLlamaFn;
}

/** Native llama.rn (Metal) is available — not Expo Go. */
export function isNativeLlamaSupported(): boolean {
  return getInitLlama() != null;
}

/** Local Llama can run (native build or Expo Go WebView runtime). */
export function isLocalLlamaSupported(): boolean {
  if (!isLocalLlamaPlatformSupported()) return false;
  return isExpoGo() || isNativeLlamaSupported();
}

export type { LlamaContext };
