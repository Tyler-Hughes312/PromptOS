import { useTheme } from "@/src/theme/ThemeProvider";
import { AppIcon } from "./AppIcon";
import { Pressable, StyleSheet, View } from "react-native";
import { Text } from "./Text";

interface ListRowProps {
  title: string;
  subtitle?: string;
  onPress?: () => void;
  showChevron?: boolean;
  right?: React.ReactNode;
  destructive?: boolean;
}

export function ListRow({ title, subtitle, onPress, showChevron = !!onPress, right, destructive }: ListRowProps) {
  const { colors } = useTheme();

  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      style={({ pressed }) => [
        styles.row,
        {
          backgroundColor: pressed ? colors.bgComposer : colors.bgElevated,
          borderBottomColor: colors.borderSubtle,
        },
      ]}
    >
      <View style={styles.textCol}>
        <Text variant="body" style={{ color: destructive ? colors.danger : colors.text }}>
          {title}
        </Text>
        {subtitle ? <Text variant="caption">{subtitle}</Text> : null}
      </View>
      {right}
      {showChevron && onPress ? (
        <AppIcon name="chevron-forward" size={18} color={colors.textMuted} />
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 14,
    minHeight: 52,
    gap: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  textCol: {
    flex: 1,
    gap: 2,
  },
});
