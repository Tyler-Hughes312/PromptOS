import type { WebView } from "react-native-webview";

type TokenHandler = (token: string) => void;

interface PendingRequest {
  onToken?: TokenHandler;
  resolve: (value: unknown) => void;
  reject: (error: Error) => void;
}

let webViewRef: WebView | null = null;
let webViewReady = false;
let readyWaiters: Array<(ready: boolean) => void> = [];

const pending = new Map<string, PendingRequest>();

function newRequestId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export function setLocalLlamaWebViewRef(ref: WebView | null): void {
  webViewRef = ref;
}

export function markLocalLlamaWebViewReady(): void {
  webViewReady = true;
  for (const waiter of readyWaiters) waiter(true);
  readyWaiters = [];
}

export function handleLocalLlamaWebViewMessage(raw: string): void {
  let data: {
    type: string;
    requestId?: string;
    token?: string;
    progress?: number;
    text?: string;
    message?: string;
    inputTokens?: number;
    outputTokens?: number;
  };

  try {
    data = JSON.parse(raw) as typeof data;
  } catch {
    return;
  }

  if (data.type === "ready") {
    markLocalLlamaWebViewReady();
    return;
  }

  if (!data.requestId) return;
  const req = pending.get(data.requestId);
  if (!req) return;

  switch (data.type) {
    case "init_progress":
      req.onToken?.(`__progress__:${data.progress ?? 0}:${data.text ?? ""}`);
      break;
    case "token":
      if (data.token) req.onToken?.(data.token);
      break;
    case "init_done":
    case "done":
      pending.delete(data.requestId);
      req.resolve(data);
      break;
    case "error":
      pending.delete(data.requestId);
      req.reject(new Error(data.message ?? "WebView inference failed"));
      break;
    default:
      break;
  }
}

function waitForWebViewReady(timeoutMs = 15000): Promise<void> {
  if (webViewReady) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      readyWaiters = readyWaiters.filter((w) => w !== onReady);
      reject(new Error("Local Llama WebView failed to start"));
    }, timeoutMs);

    const onReady = (ready: boolean) => {
      if (!ready) return;
      clearTimeout(timer);
      resolve();
    };

    readyWaiters.push(onReady);
  });
}

function postToWebView(payload: object): void {
  if (!webViewRef) {
    throw new Error("Local Llama WebView is not mounted");
  }
  const json = JSON.stringify(payload);
  const script = `window.dispatchEvent(new MessageEvent('message', { data: ${JSON.stringify(json)} })); true;`;
  webViewRef.injectJavaScript(script);
}

function runWebViewRequest<T>(
  payload: object,
  options?: { onToken?: TokenHandler },
): Promise<T> {
  const requestId = newRequestId();
  return new Promise<T>((resolve, reject) => {
    pending.set(requestId, {
      onToken: options?.onToken,
      resolve: (value) => resolve(value as T),
      reject,
    });
    postToWebView({ ...payload, requestId });
  });
}

export async function initExpoGoModel(
  modelId: string,
  onProgress?: (fraction: number, text: string) => void,
): Promise<void> {
  await waitForWebViewReady();
  await runWebViewRequest<{ type: string }>(
    { type: "init", modelId },
    {
      onToken: (token) => {
        if (!token.startsWith("__progress__:") || !onProgress) return;
        const [, fractionRaw, ...textParts] = token.split(":");
        onProgress(Number(fractionRaw) || 0, textParts.join(":"));
      },
    },
  );
}

export async function completeExpoGoChat(
  messages: Array<{ role: string; content: string }>,
  onToken: (token: string) => void,
): Promise<{ inputTokens: number; outputTokens: number; text: string }> {
  await waitForWebViewReady();
  const result = await runWebViewRequest<{
    inputTokens?: number;
    outputTokens?: number;
    text?: string;
  }>({ type: "complete", messages }, { onToken });
  return {
    inputTokens: result.inputTokens ?? Math.ceil(JSON.stringify(messages).length / 4),
    outputTokens: result.outputTokens ?? Math.ceil((result.text ?? "").length / 4),
    text: result.text ?? "",
  };
}

export async function resetExpoGoEngine(): Promise<void> {
  if (!webViewRef) return;
  try {
    await runWebViewRequest<{ type: string }>({ type: "reset" });
  } catch {
    postToWebView({ type: "reset" });
  }
}

export function resetExpoGoBridgeForTests(): void {
  webViewRef = null;
  webViewReady = false;
  readyWaiters = [];
  pending.clear();
}
