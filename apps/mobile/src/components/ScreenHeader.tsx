import { colors, radius } from "@/src/theme/tokens";
import { typography } from "@/src/theme/typography";
import { Pressable, StyleSheet, Text, View } from "react-native";

interface ScreenHeaderProps {
  backLabel?: string;
  title?: string;
  onBack: () => void;
}

export function ScreenHeader({ backLabel = "Back", title, onBack }: ScreenHeaderProps) {
  return (
    <View style={styles.wrap}>
      <Pressable style={styles.backBtn} onPress={onBack} hitSlop={8}>
        <Text style={styles.backText}>← {backLabel}</Text>
      </Pressable>
      {title ? <Text style={styles.title}>{title}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 12,
    gap: 8,
  },
  backBtn: {
    alignSelf: "flex-start",
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: radius.full,
    backgroundColor: colors.surfaceGlass,
    borderWidth: 1,
    borderColor: colors.border,
  },
  backText: {
    ...typography.mono,
    fontSize: 13,
  },
  title: {
    ...typography.heading,
    fontSize: 22,
  },
});
