import { Platform, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

/** Narrow phones — slightly tighter typography and touch targets. */
export function useIsCompactScreen(): boolean {
  const { width } = useWindowDimensions();
  return width < 390;
}

export function useIsNativeMobile(): boolean {
  return Platform.OS === "ios" || Platform.OS === "android";
}

/** Phone/tablet layouts — native or typical app viewport (including local web preview). */
export function useMobileLayout(): boolean {
  const { width, height } = useWindowDimensions();
  return useIsNativeMobile() || width < 768 || height < 820;
}

/** Shared horizontal padding for screen edges. */
export const screenPaddingX = 16;

/** Top inset for content below the status bar on edge-to-edge screens. */
export function useStatusBarInset(): number {
  return useSafeAreaInsets().top;
}

/** Bottom padding for scroll content above the fixed tab bar. */
export function useDockScrollPadding(extra = 16): number {
  return 72 + extra;
}

/** Reserve space for home composer + dock so chat never sits underneath. */
export function useHomeComposerInset(): number {
  return useMobileLayout() ? 128 : 112;
}

