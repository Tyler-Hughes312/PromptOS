import type { ToolId } from "@promptos/shared";
import { TOOL_REGISTRY, isLocalDeviceTool } from "@promptos/shared";
import * as Haptics from "expo-haptics";
import { useRouter } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import Animated, { Layout } from "react-native-reanimated";
import { colors, radius } from "../theme/tokens";
import { typography } from "../theme/typography";
import { ToolLogo } from "./ToolLogo";

interface ConnectToolCardProps {
  toolId: ToolId;
  isConnected: boolean;
  fullWidth?: boolean;
  onConnect: (toolId: ToolId, apiKey: string) => Promise<void>;
  onDisconnect: (toolId: ToolId) => Promise<void>;
}

export function ConnectToolCard({ toolId, isConnected, fullWidth, onDisconnect }: ConnectToolCardProps) {
  const router = useRouter();
  const tool = TOOL_REGISTRY[toolId];
  const [loading, setLoading] = useState(false);

  const openSetup = () => {
    if (isLocalDeviceTool(toolId)) return;
    router.push(`/(onboarding)/connect/${toolId}`);
  };

  const handleDisconnect = async () => {
    setLoading(true);
    try {
      await onDisconnect(toolId);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Animated.View
      layout={Layout.springify()}
      style={[styles.card, fullWidth && styles.cardFull, isConnected && styles.cardConnected]}
    >
      <Pressable onPress={isConnected ? undefined : openSetup} style={styles.header}>
        <ToolLogo toolId={toolId} size={42} />
        <View style={styles.info}>
          <Text style={styles.name}>{tool.name}</Text>
          <Text style={styles.models} numberOfLines={1}>
            {isConnected ? "Connected" : "Tap to set up"}
          </Text>
        </View>
        {isConnected ? (
          <View style={styles.badge}>
            <View style={styles.badgeDot} />
            <Text style={styles.badgeText}>Live</Text>
          </View>
        ) : (
          <Text style={styles.chevron}>→</Text>
        )}
      </Pressable>

      {isConnected ? (
        <Pressable onPress={() => void handleDisconnect()} style={styles.disconnect} disabled={loading}>
          {loading ? (
            <ActivityIndicator color={colors.error} size="small" />
          ) : (
            <Text style={styles.disconnectText}>Disconnect</Text>
          )}
        </Pressable>
      ) : null}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surfaceElevated,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    width: 260,
    overflow: "hidden",
  },
  cardFull: {
    width: "100%",
  },
  cardConnected: {
    borderColor: "rgba(16,185,129,0.35)",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    padding: 16,
  },
  info: {
    flex: 1,
    marginLeft: 12,
  },
  name: {
    ...typography.heading,
    fontSize: 15,
  },
  models: {
    ...typography.monoSmall,
    marginTop: 3,
  },
  badge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "rgba(16,185,129,0.12)",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: "rgba(16,185,129,0.25)",
  },
  badgeDot: {
    width: 5,
    height: 5,
    borderRadius: 3,
    backgroundColor: colors.success,
  },
  badgeText: {
    ...typography.monoSmall,
    fontSize: 9,
    color: colors.success,
  },
  chevron: {
    color: colors.textMuted,
    fontSize: 16,
  },
  disconnect: {
    padding: 12,
    alignItems: "center",
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  disconnectText: {
    ...typography.bodySmall,
    color: colors.error,
  },
});
