/** Metro stub — used for Expo Go bundles where llama.rn native code is unavailable. */

export async function initLlama(): Promise<never> {
  throw new Error("llama.rn native module is not available in Expo Go");
}

export async function loadLlamaModelInfo(): Promise<never> {
  throw new Error("llama.rn native module is not available in Expo Go");
}
