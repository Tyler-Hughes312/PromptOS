import { create } from "zustand";
import { deleteLocalModel, downloadModel, type LocalLlamaModelId } from "../lib/localLlama";

interface LocalLlamaState {
  isDownloading: boolean;
  isConnecting: boolean;
  isDeleting: boolean;
  downloadProgress: number;
  error: string | null;
  download: (modelId: LocalLlamaModelId) => Promise<void>;
  remove: (modelId?: LocalLlamaModelId) => Promise<void>;
  resetError: () => void;
}

export const useLocalLlamaStore = create<LocalLlamaState>((set) => ({
  isDownloading: false,
  isConnecting: false,
  isDeleting: false,
  downloadProgress: 0,
  error: null,

  download: async (modelId) => {
    set({ isDownloading: true, downloadProgress: 0, error: null });
    try {
      await downloadModel(modelId, (progress) => {
        set({ downloadProgress: progress.fraction });
      });
      set({ isDownloading: false, downloadProgress: 1 });
    } catch (err) {
      set({
        isDownloading: false,
        error: err instanceof Error ? err.message : "Download failed",
      });
      throw err;
    }
  },

  remove: async (modelId) => {
    set({ isDeleting: true, error: null });
    try {
      await deleteLocalModel(modelId);
      set({ isDeleting: false, downloadProgress: 0 });
    } catch (err) {
      set({
        isDeleting: false,
        error: err instanceof Error ? err.message : "Delete failed",
      });
      throw err;
    }
  },

  resetError: () => set({ error: null }),
}));
