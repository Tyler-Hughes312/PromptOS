import { StyleSheet } from "react-native";
import { colors, fonts } from "./tokens";

export const typography = StyleSheet.create({
  displayXL: {
    fontFamily: fonts.bodyBold,
    fontSize: 38,
    letterSpacing: -1.5,
    color: colors.text,
  },
  displayLG: {
    fontFamily: fonts.bodyBold,
    fontSize: 28,
    letterSpacing: -0.8,
    color: colors.text,
  },
  heading: {
    fontFamily: fonts.bodyBold,
    fontSize: 18,
    color: colors.text,
  },
  body: {
    fontFamily: fonts.body,
    fontSize: 15,
    lineHeight: 24,
    color: colors.textSecondary,
  },
  bodyBold: {
    fontFamily: fonts.bodyBold,
    fontSize: 15,
    lineHeight: 24,
    color: colors.text,
  },
  bodySmall: {
    fontFamily: fonts.body,
    fontSize: 13,
    lineHeight: 20,
    color: colors.textMuted,
  },
  label: {
    fontFamily: fonts.bodyMedium,
    fontSize: 11,
    letterSpacing: 1.2,
    textTransform: "uppercase" as const,
    color: colors.textMuted,
  },
  mono: {
    fontFamily: fonts.mono,
    fontSize: 12,
    color: colors.signal,
  },
  monoSmall: {
    fontFamily: fonts.mono,
    fontSize: 10,
    letterSpacing: 0.5,
    color: colors.textMuted,
  },
});
