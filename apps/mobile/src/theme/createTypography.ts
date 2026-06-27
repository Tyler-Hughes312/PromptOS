import { StyleSheet } from "react-native";
import { fonts } from "./tokens";
import type { ThemeColors } from "./semantic";

export function createTypography(colors: ThemeColors) {
  return StyleSheet.create({
    title: {
      fontFamily: fonts.bodyBold,
      fontSize: 28,
      letterSpacing: -0.8,
      lineHeight: 34,
      color: colors.text,
    },
    headline: {
      fontFamily: fonts.bodyBold,
      fontSize: 17,
      color: colors.text,
    },
    body: {
      fontFamily: fonts.body,
      fontSize: 16,
      lineHeight: 24,
      color: colors.text,
    },
    bodySecondary: {
      fontFamily: fonts.body,
      fontSize: 16,
      lineHeight: 24,
      color: colors.textSecondary,
    },
    caption: {
      fontFamily: fonts.body,
      fontSize: 13,
      lineHeight: 18,
      color: colors.textSecondary,
    },
    captionMuted: {
      fontFamily: fonts.body,
      fontSize: 12,
      lineHeight: 16,
      color: colors.textMuted,
    },
    mono: {
      fontFamily: fonts.mono,
      fontSize: 12,
      color: colors.textMuted,
    },
    label: {
      fontFamily: fonts.bodyMedium,
      fontSize: 13,
      color: colors.textSecondary,
    },
  });
}

export type Typography = ReturnType<typeof createTypography>;
