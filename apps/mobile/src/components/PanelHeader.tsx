import { screenPaddingX } from "@/src/theme/layout";
import { colors } from "@/src/theme/tokens";
import { typography } from "@/src/theme/typography";
import { StyleSheet, Text, View } from "react-native";

interface PanelHeaderProps {
  title: string;
  subtitle?: string;
}

export function PanelHeader({ title, subtitle }: PanelHeaderProps) {
  return (
    <View style={styles.wrap}>
      <Text style={styles.title}>{title}</Text>
      {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    paddingHorizontal: screenPaddingX,
    paddingTop: 4,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    backgroundColor: "rgba(8, 12, 18, 0.6)",
  },
  title: {
    ...typography.displayLG,
    fontSize: 26,
  },
  subtitle: {
    ...typography.body,
    marginTop: 4,
    fontSize: 14,
    lineHeight: 20,
    color: colors.textSecondary,
  },
});
