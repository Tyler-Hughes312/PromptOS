import type { RoutingDecision } from "@promptos/shared";
import { TOOL_REGISTRY, isLocalDeviceTool } from "@promptos/shared";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
import { colors, radius } from "../theme/tokens";
import { typography } from "../theme/typography";

interface RoutingChipProps {
  routing: RoutingDecision;
  costUSD?: number | null;
  onPress?: () => void;
}

export function RoutingChip({ routing, costUSD, onPress }: RoutingChipProps) {
  const toolName = TOOL_REGISTRY[routing.selectedTool]?.name ?? routing.selectedTool;
  const isLocal = isLocalDeviceTool(routing.selectedTool);
  const cost = isLocal
    ? "$0 · on-device"
    : costUSD != null
      ? `$${costUSD.toFixed(4)}`
      : `~$${(routing.estimatedCost / 100).toFixed(4)}`;

  const content = (
    <>
      <View style={styles.liveDot} />
      <View style={styles.content}>
        <Text style={styles.label}>ROUTED</Text>
        <Text style={styles.model}>{routing.selectedModel}</Text>
        <Text style={styles.meta}>
          {toolName} · {cost}
        </Text>
      </View>
      <View style={styles.arrow}>
        <Text style={styles.arrowText}>→</Text>
      </View>
    </>
  );

  if (onPress) {
    return (
      <Animated.View entering={FadeInDown.springify().damping(18)}>
        <Pressable style={styles.container} onPress={onPress} accessibilityRole="button" accessibilityLabel="View usage">
          {content}
        </Pressable>
      </Animated.View>
    );
  }

  return (
    <Animated.View entering={FadeInDown.springify().damping(18)} style={styles.container}>
      {content}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.signalDim,
    borderRadius: radius.md,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: colors.borderActive,
    marginBottom: 12,
    gap: 12,
  },
  liveDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.signal,
    shadowColor: colors.signal,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.9,
    shadowRadius: 6,
  },
  content: {
    flex: 1,
  },
  label: {
    ...typography.monoSmall,
    color: colors.signal,
    marginBottom: 2,
  },
  model: {
    fontFamily: typography.body.fontFamily,
    fontSize: 15,
    fontWeight: "600",
    color: colors.text,
  },
  meta: {
    ...typography.monoSmall,
    marginTop: 2,
  },
  arrow: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "rgba(0,229,204,0.12)",
    alignItems: "center",
    justifyContent: "center",
  },
  arrowText: {
    color: colors.signal,
    fontSize: 16,
  },
});
