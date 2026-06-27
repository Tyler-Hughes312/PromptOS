import AsyncStorage from "@react-native-async-storage/async-storage";
import { Appearance } from "react-native";
import { create } from "zustand";
import type { ThemeMode } from "@/src/theme/semantic";

export type ThemePreference = "system" | ThemeMode;

interface ThemeState {
  preference: ThemePreference;
  hydrated: boolean;
  hydrate: () => Promise<void>;
  setPreference: (preference: ThemePreference) => Promise<void>;
  resolvedScheme: () => ThemeMode;
}

const STORAGE_KEY = "promptos.theme.preference";

export const useThemeStore = create<ThemeState>((set, get) => ({
  preference: "system",
  hydrated: false,

  hydrate: async () => {
    try {
      const stored = await AsyncStorage.getItem(STORAGE_KEY);
      if (stored === "light" || stored === "dark" || stored === "system") {
        set({ preference: stored, hydrated: true });
        return;
      }
    } catch {
      // ignore
    }
    set({ hydrated: true });
  },

  setPreference: async (preference) => {
    set({ preference });
    await AsyncStorage.setItem(STORAGE_KEY, preference);
  },

  resolvedScheme: () => {
    const { preference } = get();
    if (preference === "light" || preference === "dark") return preference;
    return Appearance.getColorScheme() === "dark" ? "dark" : "light";
  },
}));
