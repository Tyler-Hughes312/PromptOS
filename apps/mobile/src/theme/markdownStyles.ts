import type { MarkdownStyle } from "react-native-enriched-markdown";
import type { TextStyle, ViewStyle } from "react-native";
import type { ThemeColors } from "./semantic";
import { fonts, radius } from "./tokens";

const bodyFontSize = 15;
const bodyLineHeight = 24;
const compactFontSize = 14;
const compactLineHeight = 22;

function bodyText(compact: boolean, colors: ThemeColors) {
  return {
    fontFamily: fonts.body,
    fontSize: compact ? compactFontSize : bodyFontSize,
    lineHeight: compact ? compactLineHeight : bodyLineHeight,
    color: colors.text,
  };
}

/** Styles for react-native-markdown-display (Expo Go fallback). */
export function createMarkdownDisplayStyles(
  compact = false,
  colors: ThemeColors,
): Record<string, TextStyle | ViewStyle> {
  const body = bodyText(compact, colors);

  return {
    body,
    heading1: {
      ...body,
      fontFamily: fonts.bodyBold,
      fontSize: compact ? 20 : 22,
      lineHeight: compact ? 28 : 30,
      marginTop: 16,
      marginBottom: 8,
      color: colors.text,
    },
    heading2: {
      ...body,
      fontFamily: fonts.bodyBold,
      fontSize: compact ? 18 : 19,
      lineHeight: compact ? 26 : 28,
      marginTop: 14,
      marginBottom: 6,
      color: colors.text,
    },
    heading3: {
      ...body,
      fontFamily: fonts.bodyBold,
      fontSize: compact ? 16 : 17,
      lineHeight: compact ? 24 : 26,
      marginTop: 12,
      marginBottom: 4,
      color: colors.text,
    },
    paragraph: {
      marginTop: 0,
      marginBottom: 12,
    },
    strong: {
      fontFamily: fonts.bodyBold,
      color: colors.text,
    },
    em: {
      fontStyle: "italic",
    },
    s: {
      textDecorationLine: "line-through",
      color: colors.textMuted,
    },
    blockquote: {
      backgroundColor: colors.bgElevated,
      borderColor: colors.accentMuted,
      borderLeftWidth: 3,
      marginLeft: 0,
      paddingHorizontal: 12,
      paddingVertical: 8,
      marginVertical: 10,
    },
    bullet_list: {
      marginBottom: 10,
    },
    ordered_list: {
      marginBottom: 10,
    },
    list_item: {
      marginBottom: 6,
    },
    code_inline: {
      fontFamily: fonts.mono,
      fontSize: compact ? 12 : 13,
      color: colors.accent,
      backgroundColor: colors.bgComposer,
      borderColor: colors.borderSubtle,
      borderWidth: 1,
      borderRadius: radius.sm,
      paddingHorizontal: 6,
      paddingVertical: 2,
    },
    fence: {
      fontFamily: fonts.mono,
      fontSize: compact ? 12 : 13,
      color: colors.text,
      backgroundColor: colors.bgComposer,
      borderColor: colors.borderSubtle,
      borderWidth: 1,
      borderRadius: radius.md,
      padding: 12,
      marginVertical: 10,
    },
    code_block: {
      fontFamily: fonts.mono,
      fontSize: compact ? 12 : 13,
      color: colors.text,
      backgroundColor: colors.bgComposer,
      borderColor: colors.borderSubtle,
      borderWidth: 1,
      borderRadius: radius.md,
      padding: 12,
      marginVertical: 10,
    },
    table: {
      borderWidth: 1,
      borderColor: colors.borderSubtle,
      borderRadius: radius.sm,
      marginVertical: 10,
    },
    thead: {},
    tbody: {},
    th: {
      flex: 1,
      padding: 8,
      backgroundColor: colors.bgElevated,
      borderColor: colors.borderSubtle,
      borderRightWidth: 1,
    },
    tr: {
      borderBottomWidth: 1,
      borderColor: colors.borderSubtle,
      flexDirection: "row",
    },
    td: {
      flex: 1,
      padding: 8,
      borderColor: colors.borderSubtle,
      borderRightWidth: 1,
    },
    link: {
      color: colors.accent,
      textDecorationLine: "underline",
    },
    hr: {
      backgroundColor: colors.borderSubtle,
      height: 1,
      marginVertical: 14,
    },
    text: body,
  };
}

/** Styles for react-native-streamdown / enriched-markdown (dev builds). */
export function createEnrichedMarkdownStyle(compact = false, colors: ThemeColors): MarkdownStyle {
  const body = bodyText(compact, colors);

  return {
    paragraph: {
      ...body,
      marginTop: 0,
      marginBottom: 12,
    },
    h1: {
      ...body,
      fontFamily: fonts.bodyBold,
      fontSize: compact ? 20 : 22,
      lineHeight: compact ? 28 : 30,
      marginTop: 16,
      marginBottom: 8,
      color: colors.text,
    },
    h2: {
      ...body,
      fontFamily: fonts.bodyBold,
      fontSize: compact ? 18 : 19,
      lineHeight: compact ? 26 : 28,
      marginTop: 14,
      marginBottom: 6,
      color: colors.text,
    },
    h3: {
      ...body,
      fontFamily: fonts.bodyBold,
      fontSize: compact ? 16 : 17,
      lineHeight: compact ? 24 : 26,
      marginTop: 12,
      marginBottom: 4,
      color: colors.text,
    },
    blockquote: {
      ...body,
      borderColor: colors.accentMuted,
      borderWidth: 3,
      gapWidth: 10,
      backgroundColor: colors.bgElevated,
      marginTop: 10,
      marginBottom: 10,
    },
    list: {
      ...body,
      bulletColor: colors.accent,
      markerColor: colors.textSecondary,
      gapWidth: 8,
    },
    code: {
      fontFamily: fonts.mono,
      fontSize: compact ? 12 : 13,
      color: colors.accent,
      backgroundColor: colors.bgComposer,
      borderColor: colors.borderSubtle,
    },
    codeBlock: {
      fontFamily: fonts.mono,
      fontSize: compact ? 12 : 13,
      color: colors.text,
      backgroundColor: colors.bgComposer,
      borderColor: colors.borderSubtle,
      borderRadius: radius.md,
      borderWidth: 1,
      padding: 12,
      marginTop: 10,
      marginBottom: 10,
    },
    table: {
      ...body,
      headerFontFamily: fonts.bodyBold,
      headerBackgroundColor: colors.bgElevated,
      headerTextColor: colors.text,
      rowEvenBackgroundColor: colors.bgComposer,
      rowOddBackgroundColor: colors.bgElevated,
      borderColor: colors.borderSubtle,
      borderWidth: 1,
      borderRadius: radius.sm,
      cellPaddingHorizontal: 8,
      cellPaddingVertical: 6,
      marginTop: 10,
      marginBottom: 10,
    },
    link: {
      color: colors.accent,
      underline: true,
    },
    strong: {
      fontFamily: fonts.bodyBold,
      color: colors.text,
    },
    em: {
      fontStyle: "italic",
    },
    thematicBreak: {
      color: colors.borderSubtle,
      height: 1,
      marginTop: 14,
      marginBottom: 14,
    },
  };
}
