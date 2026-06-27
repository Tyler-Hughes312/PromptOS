/** Layout tokens — colors live in theme/semantic via useTheme(). */
export const fonts = {
  body: "DMSans_400Regular",
  bodyMedium: "DMSans_500Medium",
  bodyBold: "DMSans_700Bold",
  mono: "JetBrainsMono_400Regular",
  monoMedium: "JetBrainsMono_500Medium",
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
} as const;

export const radius = {
  sm: 10,
  md: 14,
  lg: 18,
  xl: 24,
  full: 9999,
} as const;

/** @deprecated Use useTheme().colors instead */
export const colors = {
  void: "#0D0D0F",
  voidDeep: "#0D0D0F",
  surface: "#17171A",
  surfaceElevated: "#17171A",
  surfaceGlass: "rgba(255, 255, 255, 0.04)",
  surfaceGlassHover: "rgba(255, 255, 255, 0.07)",
  border: "rgba(255, 255, 255, 0.1)",
  borderActive: "rgba(16, 163, 127, 0.45)",
  signal: "#10A37F",
  signalDim: "rgba(16, 163, 127, 0.15)",
  signalGlow: "rgba(16, 163, 127, 0.35)",
  ember: "#FF6B35",
  emberDim: "rgba(255, 107, 53, 0.15)",
  violet: "#8B5CF6",
  success: "#22C55E",
  warning: "#F59E0B",
  error: "#EF4444",
  text: "#F5F5F7",
  textSecondary: "#A1A1AA",
  textMuted: "#71717A",
  textMono: "#10A37F",
  bg: "#0D0D0F",
  accent: "#10A37F",
  accentGlow: "#10A37F",
  accentMuted: "#0D8A6A",
} as const;
