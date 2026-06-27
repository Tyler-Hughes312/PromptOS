import { useTheme } from "./ThemeProvider";
import type { ThemeMode } from "./semantic";
import { Platform, type ViewStyle } from "react-native";

function shadow(
  mode: ThemeMode,
  level: "sm" | "md" | "lg",
  color: string,
): ViewStyle {
  if (Platform.OS === "android") {
    const elevation = level === "sm" ? 2 : level === "md" ? 4 : 8;
    return { elevation };
  }

  const presets = {
    sm: { opacity: mode === "dark" ? 0.28 : 0.06, radius: 6, offsetY: 2 },
    md: { opacity: mode === "dark" ? 0.35 : 0.08, radius: 12, offsetY: 4 },
    lg: { opacity: mode === "dark" ? 0.45 : 0.1, radius: 20, offsetY: 8 },
  } as const;

  const p = presets[level];
  return {
    shadowColor: mode === "dark" ? "#000000" : color,
    shadowOpacity: p.opacity,
    shadowRadius: p.radius,
    shadowOffset: { width: 0, height: p.offsetY },
  };
}

export function useElevation() {
  const { mode, colors } = useTheme();

  return {
    card: shadow(mode, "sm", colors.text),
    composer: shadow(mode, "md", colors.accent),
    floating: shadow(mode, "lg", colors.text),
  };
}
