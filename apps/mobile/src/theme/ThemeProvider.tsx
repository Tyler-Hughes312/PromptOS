import { useThemeStore } from "@/src/stores/themeStore";
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { Appearance } from "react-native";
import type { ThemeColors, ThemeMode } from "./semantic";
import { darkTheme } from "./themes/dark";
import { lightTheme } from "./themes/light";

interface ThemeContextValue {
  colors: ThemeColors;
  mode: ThemeMode;
  preference: ReturnType<typeof useThemeStore.getState>["preference"];
  setPreference: (p: ReturnType<typeof useThemeStore.getState>["preference"]) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const preference = useThemeStore((s) => s.preference);
  const hydrate = useThemeStore((s) => s.hydrate);
  const setPreference = useThemeStore((s) => s.setPreference);
  const [systemScheme, setSystemScheme] = useState<ThemeMode>(
    Appearance.getColorScheme() === "dark" ? "dark" : "light",
  );

  useEffect(() => {
    void hydrate();
  }, [hydrate]);

  useEffect(() => {
    const sub = Appearance.addChangeListener(({ colorScheme }) => {
      setSystemScheme(colorScheme === "dark" ? "dark" : "light");
    });
    return () => sub.remove();
  }, []);

  const mode: ThemeMode =
    preference === "system" ? systemScheme : preference;

  const value = useMemo<ThemeContextValue>(
    () => ({
      colors: mode === "dark" ? darkTheme : lightTheme,
      mode,
      preference,
      setPreference,
    }),
    [mode, preference, setPreference],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used within ThemeProvider");
  return ctx;
}
