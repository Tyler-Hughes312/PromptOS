import { useAgentMissionStore } from "@/src/stores/agentMissionStore";
import { useShellStore } from "@/src/stores/shellStore";
import * as Haptics from "expo-haptics";
import { ActivityIndicator, Pressable, StyleSheet, View } from "react-native";
import { useMobileLayout } from "../theme/layout";
import { useTheme } from "@/src/theme/ThemeProvider";
import { radius } from "@/src/theme/tokens";
import { Card, Text } from "@/src/ui";

export function AgentMissionBanner() {
  const { colors } = useTheme();
  const missions = useAgentMissionStore((s) => s.missions);
  const setActiveTab = useShellStore((s) => s.setActiveTab);
  const selectMission = useAgentMissionStore((s) => s.selectMission);
  const mobile = useMobileLayout();

  const active = missions.find(
    (m) =>
      m.status === "running" ||
      m.isExecuting ||
      m.status === "awaiting_approval" ||
      m.status === "awaiting_confirmation" ||
      m.isPlanning,
  );

  if (!active) return null;

  const stepCount = active.plan?.steps.length ?? 0;
  const completedSteps = active.stepUpdates.filter((u) => u.status === "completed").length;

  let status = "Review plan";
  if (active.isPlanning) status = "Planning mission…";
  else if (active.status === "awaiting_confirmation") status = "Awaiting your confirmation";
  else if (active.isExecuting || active.status === "running") status = `Running · ${completedSteps}/${stepCount} steps`;
  else if (active.stepUpdates.length > 0) status = "Mission complete";
  else if (stepCount > 0) status = `${stepCount} steps ready`;

  const openAgent = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    selectMission(active.taskId);
    setActiveTab("agent");
  };

  return (
    <Pressable style={[styles.wrap, mobile && styles.wrapMobile]} onPress={openAgent}>
      <Card style={styles.card}>
        <View style={styles.row}>
          {active.isPlanning ? (
            <ActivityIndicator size="small" color={colors.accent} />
          ) : (
            <View style={[styles.dot, { backgroundColor: colors.accent }]} />
          )}
          <View style={styles.meta}>
            <Text variant="caption" style={{ color: colors.accent }}>
              Agent mission
            </Text>
            <Text variant="headline" numberOfLines={1}>
              {active.goal}
            </Text>
            <Text variant="captionMuted">{status}</Text>
          </View>
          <Text variant="caption" style={{ color: colors.accent }}>
            Open
          </Text>
        </View>
      </Card>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: {
    marginBottom: 12,
  },
  wrapMobile: {
    marginBottom: 8,
  },
  card: {
    padding: 12,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  meta: {
    flex: 1,
    gap: 2,
  },
});
