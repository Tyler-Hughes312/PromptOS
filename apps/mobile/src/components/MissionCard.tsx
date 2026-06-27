import type { AgentMissionState } from "@/src/stores/agentMissionStore";
import { formatRelativeTime } from "@/src/lib/formatRelativeTime";
import { useTheme } from "@/src/theme/ThemeProvider";
import { radius } from "@/src/theme/tokens";
import { Text } from "@/src/ui";
import { Ionicons } from "@expo/vector-icons";
import { Pressable, StyleSheet, View } from "react-native";

const STATUS_LABEL: Record<string, string> = {
  planning: "Planning",
  awaiting_approval: "Ready",
  running: "Running",
  completed: "Done",
  failed: "Failed",
  cancelled: "Cancelled",
};

interface MissionCardProps {
  mission: AgentMissionState;
  onPress: () => void;
  compact?: boolean;
}

export function MissionCard({ mission, onPress, compact = true }: MissionCardProps) {
  const { colors } = useTheme();
  const stepCount = mission.plan?.steps.length ?? 0;
  const completedSteps = mission.stepUpdates.filter((u) => u.status === "completed").length;
  const isRunning = mission.status === "running" || mission.isExecuting;
  const progress = isRunning && stepCount > 0 ? `${completedSteps}/${stepCount}` : null;

  const statusColor =
    isRunning
      ? colors.accent
      : mission.status === "failed"
        ? colors.danger
        : mission.status === "completed"
          ? colors.success
          : mission.status === "awaiting_approval"
            ? colors.accent
            : colors.textMuted;

  const statusLabel = mission.isPlanning ? "Planning…" : STATUS_LABEL[mission.status] ?? mission.status;
  const timeLabel = formatRelativeTime(mission.completedAt ?? mission.startedAt);

  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.pressable, pressed && { opacity: 0.85 }]}>
      <View style={[styles.card, { backgroundColor: colors.bgElevated, borderColor: colors.borderSubtle }]}>
        <View style={styles.row}>
          <View style={[styles.iconWrap, { backgroundColor: colors.accentSoft }]}>
            <Ionicons
              name={isRunning ? "play-circle" : mission.status === "completed" ? "checkmark-circle" : "compass-outline"}
              size={18}
              color={statusColor}
            />
          </View>
          <View style={styles.meta}>
            <Text variant={compact ? "body" : "headline"} numberOfLines={1}>
              {mission.goal}
            </Text>
            <Text variant="captionMuted" numberOfLines={1}>
              {timeLabel}
              {progress ? ` · ${progress} steps` : ""}
            </Text>
          </View>
          <View style={[styles.pill, { backgroundColor: colors.accentSoft }]}>
            <Text variant="caption" style={[styles.pillText, { color: statusColor }]}>
              {statusLabel}
            </Text>
          </View>
        </View>
        {mission.error ? (
          <Text variant="caption" style={{ color: colors.danger, marginTop: 8 }} numberOfLines={2}>
            {mission.error}
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pressable: {
    marginBottom: 8,
  },
  card: {
    borderRadius: radius.lg,
    borderWidth: 1,
    paddingVertical: 12,
    paddingHorizontal: 12,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  iconWrap: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  meta: {
    flex: 1,
    gap: 2,
    minWidth: 0,
  },
  pill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radius.full,
  },
  pillText: {
    fontSize: 11,
    fontWeight: "600",
  },
});
