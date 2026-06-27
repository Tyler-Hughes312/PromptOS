import AsyncStorage from "@react-native-async-storage/async-storage";
import * as FileSystem from "expo-file-system/legacy";
import type { LocalExecutePayload, LocalRoutePayload, RoutingBotDecision } from "@promptos/shared";
import { RoutingBotDecisionSchema } from "@promptos/shared";
import {
  downloadExpoGoModel,
  isExpoGoModelReady,
  streamExpoGoCompletion,
} from "./expoGoEngine";
import {
  DEFAULT_LOCAL_MODEL,
  LLAMA_STOP_WORDS,
  LOCAL_LLAMA_MODELS,
  type LocalLlamaModelId,
} from "./models";
import { getInitLlama, type LlamaContext } from "./native";
import { isExpoGo, isLocalLlamaPlatformSupported } from "./runtime";
import type { DownloadProgress, LocalCompletionResult } from "./types";

const STORAGE_KEYS = {
  modelId: "@promptos/local_llama_model_id",
  modelPath: "@promptos/local_llama_model_path",
} as const;

export type { DownloadProgress, LocalCompletionResult } from "./types";

let activeContext: LlamaContext | null = null;
let activeModelPath: string | null = null;
let downloadTask: FileSystem.DownloadResumable | null = null;

export async function getStoredModelId(): Promise<LocalLlamaModelId> {
  const stored = await AsyncStorage.getItem(STORAGE_KEYS.modelId);
  if (stored && stored in LOCAL_LLAMA_MODELS) {
    return stored as LocalLlamaModelId;
  }
  return DEFAULT_LOCAL_MODEL;
}

export async function getStoredModelPath(): Promise<string | null> {
  if (!isLocalLlamaPlatformSupported() || isExpoGo()) return null;
  const path = await AsyncStorage.getItem(STORAGE_KEYS.modelPath);
  if (!path) return null;
  const info = await FileSystem.getInfoAsync(path);
  return info.exists ? path : null;
}

export async function isModelDownloaded(modelId?: LocalLlamaModelId): Promise<boolean> {
  if (!isLocalLlamaPlatformSupported()) return false;
  const id = modelId ?? (await getStoredModelId());
  if (isExpoGo()) {
    return isExpoGoModelReady(id);
  }
  const spec = LOCAL_LLAMA_MODELS[id];
  const dir = `${FileSystem.documentDirectory ?? ""}models/`;
  const targetPath = `${dir}${spec.filename}`;
  const info = await FileSystem.getInfoAsync(targetPath);
  return info.exists;
}

export async function downloadModel(
  modelId: LocalLlamaModelId,
  onProgress?: (progress: DownloadProgress) => void,
): Promise<string> {
  if (!isLocalLlamaPlatformSupported()) {
    throw new Error("On-device Llama is not available on web.");
  }

  if (isExpoGo()) {
    await downloadExpoGoModel(modelId, onProgress);
    return `expo-go://${modelId}`;
  }

  const initLlama = getInitLlama();
  if (!initLlama) {
    throw new Error(
      "On-device Llama requires Expo Go on iPhone or a native build (npx expo run:ios).",
    );
  }

  if (downloadTask) {
    await downloadTask.cancelAsync().catch(() => undefined);
    downloadTask = null;
  }

  const spec = LOCAL_LLAMA_MODELS[modelId];
  const dir = `${FileSystem.documentDirectory ?? ""}models/`;
  await FileSystem.makeDirectoryAsync(dir, { intermediates: true });
  const targetPath = `${dir}${spec.filename}`;

  const existing = await FileSystem.getInfoAsync(targetPath);
  if (existing.exists) {
    await AsyncStorage.multiSet([
      [STORAGE_KEYS.modelId, modelId],
      [STORAGE_KEYS.modelPath, targetPath],
    ]);
    return targetPath;
  }

  downloadTask = FileSystem.createDownloadResumable(
    spec.downloadUrl,
    targetPath,
    {},
    (progress) => {
      const { totalBytesWritten, totalBytesExpectedToWrite } = progress;
      onProgress?.({
        totalBytes: totalBytesExpectedToWrite,
        downloadedBytes: totalBytesWritten,
        fraction:
          totalBytesExpectedToWrite > 0
            ? totalBytesWritten / totalBytesExpectedToWrite
            : 0,
      });
    },
  );

  const result = await downloadTask.downloadAsync();
  downloadTask = null;

  if (!result?.uri) {
    throw new Error("Model download failed");
  }

  await AsyncStorage.multiSet([
    [STORAGE_KEYS.modelId, modelId],
    [STORAGE_KEYS.modelPath, result.uri],
  ]);

  return result.uri;
}

export async function releaseEngine(): Promise<void> {
  if (activeContext) {
    await activeContext.release().catch(() => undefined);
    activeContext = null;
    activeModelPath = null;
  }
}

async function ensureContext(modelPath: string): Promise<LlamaContext> {
  const initLlama = getInitLlama();
  if (!initLlama) {
    throw new Error("Native Llama module unavailable.");
  }

  if (activeContext && activeModelPath === modelPath) {
    return activeContext;
  }

  await releaseEngine();

  activeContext = await initLlama({
    model: modelPath.startsWith("file://") ? modelPath : `file://${modelPath}`,
    use_mlock: true,
    n_ctx: 4096,
    n_gpu_layers: 99,
  });
  activeModelPath = modelPath;
  return activeContext;
}

async function streamNativeCompletion(
  payload: LocalExecutePayload,
  callbacks: {
    onToken: (token: string) => void;
    onDone: (result: LocalCompletionResult) => void;
    onError: (error: Error) => void;
  },
): Promise<void> {
  const start = Date.now();

  const modelId = (payload.model in LOCAL_LLAMA_MODELS
    ? payload.model
    : await getStoredModelId()) as LocalLlamaModelId;

  let modelPath = await getStoredModelPath();
  if (!modelPath || !(await isModelDownloaded(modelId))) {
    modelPath = await downloadModel(modelId);
  }

  const context = await ensureContext(modelPath);

  const messages: Array<{ role: string; content: string }> = [
    { role: "system", content: payload.systemPrompt },
  ];

  for (const msg of payload.conversationHistory ?? []) {
    if (msg.role === "system") continue;
    messages.push({ role: msg.role, content: msg.content });
  }

  messages.push({ role: "user", content: payload.userPrompt });

  let streamedText = "";
  const result = await context.completion(
    {
      messages,
      n_predict: 1024,
      stop: LLAMA_STOP_WORDS,
    },
    (data) => {
      streamedText += data.token;
      callbacks.onToken(data.token);
    },
  );

  const inputTokens = result.timings?.prompt_n ?? Math.ceil(payload.userPrompt.length / 4);
  const outputTokens = result.timings?.predicted_n ?? Math.ceil((result.text || streamedText).length / 4);

  callbacks.onDone({
    text: result.text || streamedText,
    inputTokens,
    outputTokens,
    latencyMs: Date.now() - start,
  });
}

export async function streamLocalCompletion(
  payload: LocalExecutePayload,
  callbacks: {
    onToken: (token: string) => void;
    onDone: (result: LocalCompletionResult) => void;
    onError: (error: Error) => void;
  },
): Promise<void> {
  try {
    if (!isLocalLlamaPlatformSupported()) {
      throw new Error("On-device Llama is not available on web.");
    }
    if (isExpoGo()) {
      await streamExpoGoCompletion(payload, callbacks);
      return;
    }
    await streamNativeCompletion(payload, callbacks);
  } catch (err) {
    callbacks.onError(err instanceof Error ? err : new Error("Local inference failed"));
  }
}

export async function runLocalRouting(payload: LocalRoutePayload): Promise<RoutingBotDecision | null> {
  const modelId = await getStoredModelId();
  let raw = "";
  await streamLocalCompletion(
    {
      model: modelId,
      systemPrompt: payload.systemPrompt,
      userPrompt: payload.userPrompt,
      conversationHistory: [],
      conversationId: payload.conversationId,
    },
    {
      onToken: (token) => {
        raw += token;
      },
      onDone: () => {},
      onError: (err) => {
        throw err;
      },
    },
  );

  const match = raw.trim().match(/\{[\s\S]*\}/);
  if (!match) return null;
  try {
    const parsed = RoutingBotDecisionSchema.safeParse(JSON.parse(match[0]));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

export async function cancelDownload(): Promise<void> {
  if (downloadTask) {
    await downloadTask.cancelAsync().catch(() => undefined);
    downloadTask = null;
  }
}

export interface ModelStorageInfo {
  modelId: LocalLlamaModelId;
  filename: string;
  /** Human-readable storage location */
  locationLabel: string;
  /** File path when available (native builds only) */
  filePath: string | null;
  sizeBytes: number | null;
  sizeLabel: string | null;
  isExpoGoRuntime: boolean;
}

export async function getModelStorageInfo(
  modelId?: LocalLlamaModelId,
): Promise<ModelStorageInfo | null> {
  if (!isLocalLlamaPlatformSupported()) return null;

  const id = modelId ?? (await getStoredModelId());
  const spec = LOCAL_LLAMA_MODELS[id];
  const expoGoRuntime = isExpoGo();

  if (expoGoRuntime) {
    const ready = await isExpoGoModelReady(id);
    if (!ready) return null;
    return {
      modelId: id,
      filename: spec.filename,
      locationLabel: "Expo Go app cache (WebView / MLC model cache)",
      filePath: null,
      sizeBytes: null,
      sizeLabel: spec.sizeLabel,
      isExpoGoRuntime: true,
    };
  }

  const dir = `${FileSystem.documentDirectory ?? ""}models/`;
  const targetPath = `${dir}${spec.filename}`;
  const info = await FileSystem.getInfoAsync(targetPath);
  if (!info.exists) return null;

  return {
    modelId: id,
    filename: spec.filename,
    locationLabel: "App documents folder (private to PromptOS)",
    filePath: targetPath,
    sizeBytes: typeof info.size === "number" ? info.size : null,
    sizeLabel:
      typeof info.size === "number"
        ? `${(info.size / (1024 * 1024 * 1024)).toFixed(2)} GB`
        : spec.sizeLabel,
    isExpoGoRuntime: false,
  };
}

export async function deleteLocalModel(modelId?: LocalLlamaModelId): Promise<void> {
  await cancelDownload();
  await releaseEngine();

  const id = modelId ?? (await getStoredModelId());

  if (isExpoGo()) {
    const { clearExpoGoModel } = await import("./expoGoEngine");
    await clearExpoGoModel();
    return;
  }

  const spec = LOCAL_LLAMA_MODELS[id];
  const dir = `${FileSystem.documentDirectory ?? ""}models/`;
  const targetPath = `${dir}${spec.filename}`;
  await FileSystem.deleteAsync(targetPath, { idempotent: true });

  const remaining = await FileSystem.readDirectoryAsync(dir).catch(() => [] as string[]);
  if (remaining.length === 0) {
    await FileSystem.deleteAsync(dir, { idempotent: true });
  }

  await AsyncStorage.multiRemove([STORAGE_KEYS.modelId, STORAGE_KEYS.modelPath]);
}

export { isLocalLlamaSupported, isNativeLlamaSupported } from "./native";
