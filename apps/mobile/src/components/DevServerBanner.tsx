import { useApiHealthStore } from "@/src/stores/apiHealthStore";
import { isExpoGoClient } from "@/src/lib/apiUrl";
import { useTheme } from "@/src/theme/ThemeProvider";
import { radius } from "@/src/theme/tokens";
import { Text } from "@/src/ui";
import { useEffect } from "react";
import { ActivityIndicator, Pressable, StyleSheet, View } from "react-native";

export function DevServerBanner() {
  const health = useApiHealthStore();
  const { colors } = useTheme();

  useEffect(() => {
    void health.check();
    const timer = setInterval(() => {
      if (useApiHealthStore.getState().status !== "online") {
        void health.check();
      }
    }, 8000);
    return () => clearInterval(timer);
  }, [health.check]);

  if (!__DEV__) return null;

  const offline = health.status === "offline";
  const checking = health.status === "checking" && !health.lastCheckedAt;

  return (
    <Pressable
      style={[
        styles.banner,
        {
          borderColor: offline ? colors.danger : checking ? colors.border : colors.success,
          backgroundColor: offline ? colors.dangerSoft : colors.bgElevated,
        },
      ]}
      onPress={() => void health.check()}
      accessibilityRole="button"
      accessibilityLabel="Retry API connection"
    >
      <View style={styles.row}>
        {checking ? (
          <ActivityIndicator size="small" color={colors.accent} />
        ) : (
          <View
            style={[
              styles.dot,
              { backgroundColor: offline ? colors.danger : colors.success },
            ]}
          />
        )}
        <View style={styles.copy}>
          <Text variant="caption" style={{ color: colors.accent }}>
            {offline ? "API offline" : checking ? "Connecting to API…" : "API online"}
          </Text>
          <Text variant="mono" numberOfLines={2}>
            {health.url}
          </Text>
          {offline ? (
            <Text variant="captionMuted">
              {isExpoGoClient()
                ? "On your Mac run: pnpm dev:expo-go — then tap to retry."
                : "Start the API: pnpm dev:api"}
            </Text>
          ) : null}
          {health.error && offline ? (
            <Text variant="captionMuted" style={{ color: colors.danger }} numberOfLines={2}>
              {health.error}
            </Text>
          ) : null}
        </View>
        <Text variant="captionMuted">↻</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  banner: {
    marginBottom: 12,
    borderRadius: radius.md,
    borderWidth: 1,
    padding: 12,
  },
  row: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginTop: 4,
  },
  copy: {
    flex: 1,
    gap: 2,
  },
});
