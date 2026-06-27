import { create } from "zustand";
import { checkHealth, getApiUrl } from "@/src/lib/api";

interface ApiHealthState {
  url: string;
  status: "checking" | "online" | "offline";
  lastCheckedAt: string | null;
  error: string | null;
  check: () => Promise<void>;
}

export const useApiHealthStore = create<ApiHealthState>((set) => ({
  url: getApiUrl(),
  status: "checking",
  lastCheckedAt: null,
  error: null,

  check: async () => {
    const url = getApiUrl();
    set({ url, status: "checking", error: null });
    try {
      await checkHealth();
      set({
        status: "online",
        lastCheckedAt: new Date().toISOString(),
        error: null,
      });
    } catch (err) {
      set({
        status: "offline",
        lastCheckedAt: new Date().toISOString(),
        error: err instanceof Error ? err.message : "Cannot reach API",
      });
    }
  },
}));
