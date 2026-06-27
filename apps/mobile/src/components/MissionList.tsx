import { partitionMissions } from "@/src/lib/agentMissionList";
import type { AgentMissionState } from "@/src/stores/agentMissionStore";
import { useTheme } from "@/src/theme/ThemeProvider";
import { Text } from "@/src/ui";
import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { MissionCard } from "./MissionCard";

interface MissionListProps {
  missions: AgentMissionState[];
  onSelect: (taskId: string) => void;
}

export function MissionList({ missions, onSelect }: MissionListProps) {
  const { colors } = useTheme();
  const [showPast, setShowPast] = useState(false);
  const { active, past, hiddenPastCount } = partitionMissions(missions);

  if (active.length === 0 && past.length === 0) {
    return (
      <View style={styles.empty}>
        <Ionicons name="compass-outline" size={28} color={colors.textMuted} />
        <Text variant="bodySecondary" style={styles.emptyText}>
          No active missions. Describe a goal in chat or tap New mission.
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.list}>
      {active.length > 0 ? (
        <View style={styles.section}>
          <Text variant="caption" style={styles.sectionLabel}>
            Needs attention
          </Text>
          {active.map((m) => (
            <MissionCard key={m.taskId} mission={m} onPress={() => onSelect(m.taskId)} />
          ))}
        </View>
      ) : (
        <View style={[styles.clearState, { borderColor: colors.borderSubtle, backgroundColor: colors.bgComposer }]}>
          <Text variant="bodySecondary">Nothing in progress — start a new mission or check history below.</Text>
        </View>
      )}

      {past.length > 0 ? (
        <View style={styles.section}>
          <Pressable
            onPress={() => setShowPast((v) => !v)}
            style={styles.pastToggle}
            accessibilityRole="button"
            accessibilityState={{ expanded: showPast }}
          >
            <Text variant="caption" style={styles.sectionLabel}>
              Recent history
            </Text>
            <View style={styles.pastToggleRight}>
              <Text variant="captionMuted">
                {past.length}
                {hiddenPastCount > 0 ? ` of ${past.length + hiddenPastCount}` : ""}
              </Text>
              <Ionicons
                name={showPast ? "chevron-up" : "chevron-down"}
                size={16}
                color={colors.textMuted}
              />
            </View>
          </Pressable>
          {showPast
            ? past.map((m) => (
                <MissionCard key={m.taskId} mission={m} onPress={() => onSelect(m.taskId)} />
              ))
            : null}
          {showPast && hiddenPastCount > 0 ? (
            <Text variant="captionMuted" style={styles.hiddenNote}>
              {hiddenPastCount} older completed mission{hiddenPastCount === 1 ? "" : "s"} hidden
            </Text>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: 4,
  },
  section: {
    marginTop: 4,
  },
  sectionLabel: {
    marginBottom: 8,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  pastToggle: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 8,
    paddingVertical: 4,
  },
  pastToggleRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  hiddenNote: {
    marginTop: 4,
    marginBottom: 8,
  },
  clearState: {
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 12,
  },
  empty: {
    paddingVertical: 32,
    alignItems: "center",
    gap: 10,
  },
  emptyText: {
    textAlign: "center",
    maxWidth: 280,
  },
});
