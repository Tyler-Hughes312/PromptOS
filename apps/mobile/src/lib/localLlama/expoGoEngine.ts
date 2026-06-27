import { Asset } from "expo-asset";
import AsyncStorage from "@react-native-async-storage/async-storage";
import type { LocalExecutePayload } from "@promptos/shared";
import { completeExpoGoChat, initExpoGoModel } from "./expoGoBridge";
import { EXPO_GO_MLC_MODELS } from "./expoGoModels";
import {
  DEFAULT_LOCAL_MODEL,
  LOCAL_LLAMA_MODELS,
  type LocalLlamaModelId,
} from "./models";
import type { DownloadProgress, LocalCompletionResult } from "./types";

const EXPO_GO_READY_KEY = "@promptos/expo_go_llama_ready";
const EXPO_GO_MODEL_KEY = "@promptos/expo_go_llama_model";

export async function getExpoGoReadyModel(): Promise<LocalLlamaModelId | null> {
  const ready = await AsyncStorage.getItem(EXPO_GO_READY_KEY);
  if (ready !== "true") return null;
  const model = await AsyncStorage.getItem(EXPO_GO_MODEL_KEY);
  if (model && model in LOCAL_LLAMA_MODELS) {
    return model as LocalLlamaModelId;
  }
  return null;
}

export async function isExpoGoModelReady(modelId?: LocalLlamaModelId): Promise<boolean> {
  const readyModel = await getExpoGoReadyModel();
  if (!readyModel) return false;
  if (!modelId) return true;
  return readyModel === modelId;
}

export async function downloadExpoGoModel(
  modelId: LocalLlamaModelId,
  onProgress?: (progress: DownloadProgress) => void,
): Promise<void> {
  await Asset.fromModule(require("../../../assets/local-llama/expo-go-runner.html")).downloadAsync();

  const mlcModelId = EXPO_GO_MLC_MODELS[modelId];
  await initExpoGoModel(mlcModelId, (fraction, text) => {
    onProgress?.({
      totalBytes: 100,
      downloadedBytes: Math.round(fraction * 100),
      fraction,
    });
    if (text) {
      onProgress?.({
        totalBytes: 100,
        downloadedBytes: Math.round(fraction * 100),
        fraction,
      });
    }
  });

  await AsyncStorage.multiSet([
    [EXPO_GO_READY_KEY, "true"],
    [EXPO_GO_MODEL_KEY, modelId],
    ["@promptos/local_llama_model_id", modelId],
  ]);
}

export async function clearExpoGoModel(): Promise<void> {
  const { resetExpoGoEngine } = await import("./expoGoBridge");
  await resetExpoGoEngine().catch(() => undefined);
  await AsyncStorage.multiRemove([
    EXPO_GO_READY_KEY,
    EXPO_GO_MODEL_KEY,
    "@promptos/local_llama_model_id",
    "@promptos/local_llama_model_path",
  ]);
}

export async function streamExpoGoCompletion(
  payload: LocalExecutePayload,
  callbacks: {
    onToken: (token: string) => void;
    onDone: (result: LocalCompletionResult) => void;
    onError: (error: Error) => void;
  },
): Promise<void> {
  const start = Date.now();
  try {
    const modelId = (payload.model in LOCAL_LLAMA_MODELS
      ? payload.model
      : DEFAULT_LOCAL_MODEL) as LocalLlamaModelId;

    if (!(await isExpoGoModelReady(modelId))) {
      await downloadExpoGoModel(modelId);
    } else {
      await initExpoGoModel(EXPO_GO_MLC_MODELS[modelId]);
    }

    const messages: Array<{ role: string; content: string }> = [
      { role: "system", content: payload.systemPrompt },
    ];
    for (const msg of payload.conversationHistory ?? []) {
      if (msg.role === "system") continue;
      messages.push({ role: msg.role, content: msg.content });
    }
    messages.push({ role: "user", content: payload.userPrompt });

    const result = await completeExpoGoChat(messages, callbacks.onToken);
    callbacks.onDone({
      text: result.text,
      inputTokens: result.inputTokens,
      outputTokens: result.outputTokens,
      latencyMs: Date.now() - start,
    });
  } catch (err) {
    callbacks.onError(err instanceof Error ? err : new Error("Expo Go inference failed"));
  }
}
