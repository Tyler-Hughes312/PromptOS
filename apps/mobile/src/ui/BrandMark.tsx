import { useTheme } from "@/src/theme/ThemeProvider";
import { StyleSheet, View, type ViewStyle } from "react-native";
import { Text } from "./Text";

interface BrandMarkProps {
  size?: "sm" | "md" | "lg";
  style?: ViewStyle;
}

const SIZES = {
  sm: { fontSize: 17, dot: 7, gap: 7 },
  md: { fontSize: 22, dot: 8, gap: 8 },
  lg: { fontSize: 32, dot: 10, gap: 10 },
} as const;

export function BrandMark({ size = "md", style }: BrandMarkProps) {
  const { colors } = useTheme();
  const s = SIZES[size];

  return (
    <View style={[styles.row, { gap: s.gap }, style]}>
      <View style={[styles.mark, { backgroundColor: colors.accentSoft, borderColor: colors.accentMuted }]}>
        <View style={[styles.dot, { width: s.dot, height: s.dot, borderRadius: s.dot / 2, backgroundColor: colors.accent }]} />
      </View>
      <Text
        variant="headline"
        style={{ fontSize: s.fontSize, letterSpacing: -0.6, color: colors.text }}
      >
        PromptOS
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
  },
  mark: {
    width: 28,
    height: 28,
    borderRadius: 9,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  dot: {},
});
