import { StyleSheet, Text, View } from "react-native";
import { colors } from "../theme/tokens";
import { typography } from "../theme/typography";

interface SheetHeaderProps {
  title: string;
  subtitle?: string;
}

export function SheetHeader({ title, subtitle }: SheetHeaderProps) {
  return (
    <View style={styles.wrap}>
      <Text style={styles.title}>{title}</Text>
      {subtitle && <Text style={styles.subtitle}>{subtitle}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    marginBottom: 20,
  },
  title: {
    ...typography.displayLG,
    fontSize: 24,
  },
  subtitle: {
    ...typography.bodySmall,
    marginTop: 6,
  },
});
