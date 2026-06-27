import type { AgentPlan } from "@promptos/shared";
import * as Haptics from "expo-haptics";
import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
import { useTheme } from "@/src/theme/ThemeProvider";
import { radius } from "@/src/theme/tokens";
import { Button, Card, Text } from "@/src/ui";
import { Ionicons } from "@expo/vector-icons";

interface AgentPlanApprovalProps {
  plan: AgentPlan;
  onExecute: (approvedSteps: string[]) => void;
  onCancel: () => void;
  isExecuting: boolean;
}

export function AgentPlanApproval({ plan, onExecute, onCancel, isExecuting }: AgentPlanApprovalProps) {
  const { colors } = useTheme();
  const [approved, setApproved] = useState<Set<string>>(
    new Set(plan.steps.filter((s) => !s.requiresConfirmation).map((s) => s.stepId)),
  );

  const toggle = (stepId: string) => {
    Haptics.selectionAsync();
    setApproved((prev) => {
      const next = new Set(prev);
      if (next.has(stepId)) next.delete(stepId);
      else next.add(stepId);
      return next;
    });
  };

  const handleExecute = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    onExecute(Array.from(approved));
  };

  return (
    <Card>
      <Text variant="caption">Goal</Text>
      <Text variant="headline" style={styles.goal}>
        {plan.goal}
      </Text>

      <View style={styles.steps}>
        {plan.steps.map((step, i) => {
          const isApproved = approved.has(step.stepId);
          return (
            <Animated.View key={step.stepId} entering={FadeInDown.delay(i * 50)}>
              <Pressable
                style={[
                  styles.step,
                  {
                    backgroundColor: isApproved ? colors.accentSoft : colors.bgComposer,
                    borderColor: isApproved ? colors.accentMuted : colors.borderSubtle,
                  },
                ]}
                onPress={() => toggle(step.stepId)}
              >
                <View style={[styles.stepIndex, { backgroundColor: isApproved ? colors.accent : colors.borderSubtle }]}>
                  <Text variant="captionMuted" style={{ color: isApproved ? "#FFF" : colors.text }}>
                    {i + 1}
                  </Text>
                </View>
                <View style={styles.stepContent}>
                  <Text variant="caption" style={{ color: colors.accent }}>
                    {step.action}
                  </Text>
                  <Text variant="body">{step.description}</Text>
                  {step.requiresConfirmation ? (
                    <Text variant="captionMuted" style={{ color: colors.warning }}>
                      Requires confirmation
                    </Text>
                  ) : null}
                </View>
                <Ionicons
                  name={isApproved ? "checkmark-circle" : "ellipse-outline"}
                  size={22}
                  color={isApproved ? colors.accent : colors.textMuted}
                />
              </Pressable>
            </Animated.View>
          );
        })}
      </View>

      <View style={styles.actions}>
        <Button label="Cancel" variant="secondary" onPress={onCancel} style={styles.actionBtn} />
        <Button
          label={isExecuting ? "Running…" : `Run ${approved.size} steps`}
          loading={isExecuting}
          disabled={approved.size === 0}
          onPress={handleExecute}
          style={styles.actionBtnWide}
        />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  goal: {
    marginTop: 4,
    marginBottom: 16,
  },
  steps: {
    gap: 8,
  },
  step: {
    flexDirection: "row",
    alignItems: "flex-start",
    padding: 14,
    borderRadius: radius.md,
    borderWidth: 1,
    gap: 12,
  },
  stepIndex: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
  },
  stepContent: {
    flex: 1,
    gap: 4,
  },
  actions: {
    flexDirection: "row",
    gap: 12,
    marginTop: 16,
  },
  actionBtn: {
    flex: 1,
  },
  actionBtnWide: {
    flex: 2,
  },
});
