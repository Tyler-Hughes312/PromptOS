import { useTheme } from "@/src/theme/ThemeProvider";
import { radius } from "@/src/theme/tokens";
import { Text } from "@/src/ui";
import { StyleSheet, Switch, View } from "react-native";

interface ModelToggleListProps {
  models: string[];
  enabledModels: string[];
  onToggle: (model: string, enabled: boolean) => void;
  disabled?: boolean;
}

export function ModelToggleList({
  models,
  enabledModels,
  onToggle,
  disabled,
}: ModelToggleListProps) {
  const { colors } = useTheme();
  const enabledSet = new Set(enabledModels);

  return (
    <View style={styles.list}>
      <Text variant="caption" style={styles.label}>
        Routing models
      </Text>
      {models.map((model) => {
        const enabled = enabledSet.has(model);
        const isLastEnabled = enabled && enabledModels.length === 1;
        return (
          <View
            key={model}
            style={[styles.row, { borderColor: colors.borderSubtle, backgroundColor: colors.bgComposer }]}
          >
            <Text variant="body" style={styles.modelName}>
              {model}
            </Text>
            <Switch
              value={enabled}
              onValueChange={(next) => onToggle(model, next)}
              disabled={disabled || (enabled && isLastEnabled)}
              trackColor={{ false: colors.border, true: colors.accentMuted }}
              thumbColor={enabled ? colors.accent : colors.textMuted}
            />
          </View>
        );
      })}
      <Text variant="captionMuted">At least one model must stay enabled for routing.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: 8,
  },
  label: {
    marginBottom: 2,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  modelName: {
    flex: 1,
    marginRight: 12,
  },
});
