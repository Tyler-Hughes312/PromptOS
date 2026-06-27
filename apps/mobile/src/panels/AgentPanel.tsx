import { AgentLiveView } from "@/src/components/AgentLiveView";
import { AgentPlanApproval } from "@/src/components/AgentPlanApproval";
import { MissionList } from "@/src/components/MissionList";
import { resolveAgentGoal } from "@/src/lib/agentLaunch";
import { useAgentMissionStore } from "@/src/stores/agentMissionStore";
import { useShellStore } from "@/src/stores/shellStore";
import { screenPaddingX, useDockScrollPadding } from "@/src/theme/layout";
import { useTheme } from "@/src/theme/ThemeProvider";
import { Button, Text, TextField } from "@/src/ui";
import { Ionicons } from "@expo/vector-icons";
import { useEffect, useState } from "react";
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, View } from "react-native";

export function AgentPanel() {
  const store = useAgentMissionStore();
  const setActiveTab = useShellStore((s) => s.setActiveTab);
  const { colors } = useTheme();
  const scrollPad = useDockScrollPadding();
  const [showNewForm, setShowNewForm] = useState(false);
  const [goalDraft, setGoalDraft] = useState("");
  const [creating, setCreating] = useState(false);

  const selected = store.missions.find((m) => m.taskId === store.selectedMissionId) ?? null;

  useEffect(() => {
    void store.fetchMissions();
  }, []);

  useEffect(() => {
    const hasRunning = store.missions.some((m) => m.status === "running" || m.isExecuting);
    if (!hasRunning) return;
    const timer = setInterval(() => {
      void store.fetchMissions();
      if (store.selectedMissionId) void store.hydrateMission(store.selectedMissionId);
    }, 5000);
    return () => clearInterval(timer);
  }, [store.missions, store.selectedMissionId]);

  const handleNewMission = async () => {
    const goal = goalDraft.trim() || resolveAgentGoal();
    if (!goal) {
      setShowNewForm(true);
      return;
    }
    setCreating(true);
    try {
      await store.createMission(goal);
      setShowNewForm(false);
      setGoalDraft("");
    } catch (err) {
      Alert.alert("Could not plan mission", err instanceof Error ? err.message : "Unknown error");
    } finally {
      setCreating(false);
    }
  };

  if (selected && store.selectedMissionId) {
    if (selected.isPlanning) {
      return (
        <View style={[styles.centered, { paddingBottom: scrollPad }]}>
          <ActivityIndicator size="large" color={colors.accent} />
          <Text variant="bodySecondary" style={styles.centeredText}>
            Planning steps…
          </Text>
        </View>
      );
    }

    return (
      <ScrollView
        style={styles.flex}
        contentContainerStyle={[styles.scroll, { paddingBottom: scrollPad }]}
        keyboardShouldPersistTaps="always"
      >
        <Pressable style={styles.backRow} onPress={() => store.selectMission(null)}>
          <Ionicons name="chevron-back" size={20} color={colors.accent} />
          <Text variant="body" style={{ color: colors.accent }}>
            All missions
          </Text>
        </Pressable>
        <Text variant="title" style={styles.pageTitle}>
          Mission
        </Text>
        {selected.error ? (
          <Text variant="body" style={{ color: colors.danger, marginBottom: 12 }}>
            {selected.error}
          </Text>
        ) : null}
        {selected.plan &&
        !selected.isExecuting &&
        selected.stepUpdates.length === 0 &&
        selected.status === "awaiting_approval" ? (
          <AgentPlanApproval
            plan={selected.plan}
            onExecute={(steps) => store.executeMission(selected.taskId, steps)}
            onCancel={() => {
              void store.cancelMission(selected.taskId);
              setActiveTab("home");
            }}
            isExecuting={selected.isExecuting}
          />
        ) : (
          <AgentLiveView
            updates={selected.stepUpdates}
            isExecuting={selected.isExecuting}
            pendingConfirmation={selected.pendingConfirmation}
            onConfirm={(approved) =>
              store.confirmMission(
                selected.taskId,
                selected.pendingConfirmation?.stepId ?? "",
                approved,
              )
            }
          />
        )}
        {(selected.status === "running" || selected.isExecuting) && (
          <Button
            label="Cancel mission"
            variant="danger"
            onPress={() => void store.cancelMission(selected.taskId)}
            style={styles.cancelBtn}
          />
        )}
      </ScrollView>
    );
  }

  return (
    <ScrollView
      style={styles.flex}
      contentContainerStyle={[styles.scroll, { paddingBottom: scrollPad }]}
      keyboardShouldPersistTaps="always"
    >
      <View style={styles.headerRow}>
        <Text variant="title">Agent</Text>
        <Button
          label="New mission"
          variant="secondary"
          onPress={() => {
            setGoalDraft(resolveAgentGoal());
            setShowNewForm((v) => !v);
          }}
        />
      </View>
      <Text variant="bodySecondary" style={styles.sub}>
        Browser tasks that need you — up to 3 at once.
      </Text>

      {showNewForm ? (
        <View style={styles.newForm}>
          <TextField
            label="Mission goal"
            value={goalDraft}
            onChangeText={setGoalDraft}
            placeholder="Research competitors and summarize findings…"
            multiline
            style={styles.goalInput}
          />
          <Button label="Plan mission" loading={creating} onPress={() => void handleNewMission()} />
        </View>
      ) : null}

      {store.isLoading && store.missions.length === 0 ? (
        <ActivityIndicator color={colors.accent} style={styles.loader} />
      ) : store.missions.length === 0 ? (
        <View style={styles.emptyWrap}>
          <Text variant="bodySecondary" style={styles.emptyText}>
            No missions yet. Plan a browser task — research, forms, or multi-step workflows.
          </Text>
          <Button label="Plan first mission" onPress={() => setShowNewForm(true)} />
        </View>
      ) : (
        <MissionList
          missions={store.missions}
          onSelect={(taskId) => store.selectMission(taskId)}
        />
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  scroll: {
    paddingHorizontal: screenPaddingX,
    paddingTop: 8,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 8,
    gap: 12,
  },
  sub: {
    marginBottom: 16,
  },
  newForm: {
    gap: 12,
    marginBottom: 20,
  },
  goalInput: {
    minHeight: 80,
    textAlignVertical: "top",
  },
  loader: {
    marginTop: 32,
  },
  emptyWrap: {
    alignItems: "center",
    paddingVertical: 32,
    gap: 12,
  },
  emptyText: {
    textAlign: "center",
  },
  backRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginBottom: 12,
  },
  pageTitle: {
    marginBottom: 16,
  },
  cancelBtn: {
    marginTop: 16,
  },
  centered: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 32,
  },
  centeredText: {
    marginTop: 12,
    textAlign: "center",
  },
});
