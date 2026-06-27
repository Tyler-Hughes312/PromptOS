import { ToolLogo } from "@/src/components/ToolLogo";
import { useSubscriptionStore } from "@/src/stores";
import { screenPaddingX } from "@/src/theme/layout";
import { useTheme } from "@/src/theme/ThemeProvider";
import { Card, ListRow, Screen, Text } from "@/src/ui";
import { CLOUD_TOOL_IDS, getProviderSetup, TOOL_REGISTRY } from "@promptos/shared";
import { useRouter } from "expo-router";
import { useEffect } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

export default function ConnectProvidersScreen() {
  const router = useRouter();
  const subs = useSubscriptionStore();
  const { colors } = useTheme();

  useEffect(() => {
    subs.fetch();
  }, []);

  useEffect(() => {
    if (subs.tools.some((t) => t.isActive)) {
      router.replace("/");
    }
  }, [subs.tools, router]);

  const connectedIds = new Set(subs.tools.filter((t) => t.isActive).map((t) => t.toolId));

  return (
    <Screen edges={["top", "bottom"]}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="always"
      >
        <Pressable style={styles.backRow} onPress={() => router.back()}>
          <Ionicons name="chevron-back" size={22} color={colors.accent} />
          <Text variant="body" style={{ color: colors.accent }}>
            Back
          </Text>
        </Pressable>

        <Text variant="title" style={styles.title}>
          Connect a provider
        </Text>
        <Text variant="bodySecondary" style={styles.subtitle}>
          PromptOS routes only through subscriptions you own. Keys are encrypted with AES-256-GCM.
        </Text>

        <Card padded={false} style={styles.list}>
          {CLOUD_TOOL_IDS.map((toolId) => {
            const tool = TOOL_REGISTRY[toolId];
            const setup = getProviderSetup(toolId);
            const connected = connectedIds.has(toolId);
            return (
              <ListRow
                key={toolId}
                title={tool.name}
                subtitle={connected ? "Connected" : setup?.proBadge ?? "Guided setup + API key"}
                onPress={() => router.push(`/(onboarding)/connect/${toolId}`)}
                right={
                  <View style={styles.rowRight}>
                    <ToolLogo toolId={toolId} size={28} />
                    {connected ? (
                      <View style={[styles.liveDot, { backgroundColor: colors.success }]} />
                    ) : null}
                  </View>
                }
              />
            );
          })}
        </Card>

        <Pressable onPress={() => router.replace("/")} style={styles.skip}>
          <Text variant="captionMuted">Skip for now</Text>
        </Pressable>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  scroll: {
    paddingHorizontal: screenPaddingX,
    paddingBottom: 40,
  },
  backRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginBottom: 12,
    marginTop: 8,
  },
  title: {
    marginBottom: 8,
  },
  subtitle: {
    marginBottom: 20,
    lineHeight: 22,
  },
  list: {
    overflow: "hidden",
    marginBottom: 24,
  },
  rowRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  liveDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  skip: {
    alignItems: "center",
  },
});
