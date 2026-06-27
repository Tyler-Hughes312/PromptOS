export interface DownloadProgress {
  totalBytes: number;
  downloadedBytes: number;
  fraction: number;
}

export interface LocalCompletionResult {
  text: string;
  inputTokens: number;
  outputTokens: number;
  latencyMs: number;
}
