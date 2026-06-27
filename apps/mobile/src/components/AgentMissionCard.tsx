import type { AgentSuggestPayload } from "@promptos/shared";
import { useTheme } from "@/src/theme/ThemeProvider";
import { radius } from "@/src/theme/tokens";
import { Button, Text } from "@/src/ui";
import { Ionicons } from "@expo/vector-icons";
import { StyleSheet, View } from "react-native";
import { useState } from "react";

interface AgentMissionCardProps {
  suggest: AgentSuggestPayload;
  onLaunch: (goal: string) => Promise<boolean>;
}

export function AgentMissionCard({ suggest, onLaunch }: AgentMissionCardProps) {
  const { colors } = useTheme();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handlePlan = async () => {
    setLoading(true);
    setError(null);
    try {
      const ok = await onLaunch(suggest.goal);
      if (!ok) setError("Could not start mission");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not start mission");
    } finally {
      setLoading(false);
    }
  };

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: colors.bgElevated, borderColor: colors.accentMuted },
      ]}
    >
      <View style={styles.header}>
        <Ionicons name="compass-outline" size={20} color={colors.accent} />
        <Text variant="caption" style={{ color: colors.accent }}>
          Browser agent
        </Text>
      </View>
      <Text variant="bodySecondary" style={styles.goal} numberOfLines={3}>
        {suggest.goal}
      </Text>
      {error ? (
        <Text variant="caption" style={{ color: colors.danger }}>
          {error}
        </Text>
      ) : null}
      <Button
        label={loading ? "Planning…" : "Plan mission"}
        onPress={() => void handlePlan()}
        disabled={loading}
        loading={loading}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    marginTop: 12,
    padding: 14,
    borderRadius: radius.md,
    borderWidth: 1,
    gap: 10,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  goal: {
    lineHeight: 20,
  },
});
