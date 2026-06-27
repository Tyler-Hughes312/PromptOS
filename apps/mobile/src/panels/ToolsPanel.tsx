import { ConnectLocalLlamaCard } from "@/src/components/ConnectLocalLlamaCard";
import { ToolConnectSheet } from "@/src/components/ToolConnectSheet";
import { ToolLogo } from "@/src/components/ToolLogo";
import { SkillsPanel } from "@/src/panels/SkillsPanel";
import { useGoogleStore, useSkillsStore, useSubscriptionStore } from "@/src/stores";
import { useShellStore } from "@/src/stores/shellStore";
import { screenPaddingX, useDockScrollPadding } from "@/src/theme/layout";
import { useTheme } from "@/src/theme/ThemeProvider";
import { Card, ListRow, Text } from "@/src/ui";
import { TOOL_IDS, TOOL_REGISTRY, getProviderSetup, getRoutableModels, isLocalDeviceTool, type ToolId } from "@promptos/shared";
import BottomSheet from "@gorhom/bottom-sheet";
import { useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Alert, ScrollView, StyleSheet, View } from "react-native";
import { ProviderBrandIcon } from "@/src/components/ProviderBrandIcon";

export function ToolsPanel() {
  const router = useRouter();
  const toolsView = useShellStore((s) => s.toolsView);
  const setToolsView = useShellStore((s) => s.setToolsView);
  const subs = useSubscriptionStore();
  const skillsStore = useSkillsStore();
  const google = useGoogleStore();
  const { colors } = useTheme();
  const scrollPad = useDockScrollPadding();
  const sheetRef = useRef<BottomSheet>(null);
  const [selectedTool, setSelectedTool] = useState<ToolId | null>(null);
  const [connectingGoogle, setConnectingGoogle] = useState(false);

  useEffect(() => {
    subs.fetch();
    skillsStore.fetch();
    void google.fetchStatus();
  }, []);

  if (toolsView === "skills") {
    return <SkillsPanel />;
  }

  const connectedIds = new Set(subs.tools.filter((t) => t.isActive).map((t) => t.toolId));
  const activeSkills = skillsStore.skills.filter((s) => s.isEnabled).length;

  const openTool = (toolId: ToolId, connected: boolean) => {
    if (!connected && !isLocalDeviceTool(toolId)) {
      router.push(`/(onboarding)/connect/${toolId}`);
      return;
    }
    setSelectedTool(toolId);
    sheetRef.current?.expand();
  };

  const googleConnected = google.connected && !google.isDevMode;

  const googleSubtitle = (() => {
    if (googleConnected && google.email) {
      return `Connected · ${google.email}`;
    }
    if (google.oauthConfigured === false) {
      return "Requires Google OAuth on server — contact admin";
    }
    return "Link your Google account for Docs, Slides & Sheets";
  })();

  const handleGoogleConnect = async () => {
    if (google.oauthConfigured === false && !google.connected) {
      Alert.alert(
        "Google Workspace unavailable",
        "Real Google sign-in requires GOOGLE_OAUTH_CLIENT_ID and GOOGLE_OAUTH_CLIENT_SECRET on the API server.",
      );
      return;
    }
    setConnectingGoogle(true);
    try {
      if (google.connected) await google.disconnect();
      else await google.connect();
    } catch (err) {
      Alert.alert("Google Workspace", err instanceof Error ? err.message : "Connection failed");
    } finally {
      setConnectingGoogle(false);
    }
  };

  return (
    <>
      <ScrollView
        style={styles.flex}
        contentContainerStyle={[styles.scroll, { paddingBottom: scrollPad }]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="always"
        keyboardDismissMode="none"
      >
        <Text variant="title" style={styles.pageTitle}>
          Tools
        </Text>

        <Text variant="caption" style={styles.sectionHint}>
          Tap a provider to connect or manage models.
        </Text>

        {subs.isLoading && subs.tools.length === 0 ? (
          <View style={styles.loadingWrap}>
            <ActivityIndicator color={colors.accent} />
            <Text variant="bodySecondary">Loading providers…</Text>
          </View>
        ) : null}

        {subs.error ? (
          <Card style={styles.errorCard}>
            <Text variant="bodySecondary">{subs.error}</Text>
            <ListRow title="Retry" onPress={() => void subs.fetch()} />
          </Card>
        ) : null}

        {!subs.isLoading && connectedIds.size === 0 ? (
          <Card style={styles.emptyCard}>
            <Text variant="headline">No providers connected</Text>
            <Text variant="bodySecondary">
              Connect a cloud provider or on-device Llama to start routing prompts.
            </Text>
          </Card>
        ) : null}

        <Text variant="caption" style={styles.sectionLabel}>
          Behaviors
        </Text>
        <Card padded={false} style={styles.listGroup}>
          <ListRow
            title="Skills"
            subtitle={`${activeSkills} active · Add and edit custom behaviors`}
            onPress={() => setToolsView("skills")}
          />
        </Card>

        <Text variant="caption" style={styles.sectionLabel}>
          Integrations
        </Text>
        <Card padded={false} style={styles.listGroup}>
          <ListRow
            title="Google Workspace"
            subtitle={googleSubtitle}
            onPress={() => void handleGoogleConnect()}
            right={
              <View style={styles.rowRight}>
                {connectingGoogle || google.isLoading ? (
                  <ActivityIndicator color={colors.accent} size="small" />
                ) : (
                  <ProviderBrandIcon brand="google" size={28} />
                )}
                {googleConnected ? (
                  <View style={[styles.liveDot, { backgroundColor: colors.success }]} />
                ) : null}
              </View>
            }
          />
        </Card>

        <Text variant="caption" style={styles.sectionLabel}>
          On your device
        </Text>
        <ConnectLocalLlamaCard
          fullWidth
          isConnected={connectedIds.has("local_llama")}
          onConnectionChange={async () => {
            await subs.fetch();
          }}
        />

        <Text variant="caption" style={styles.sectionLabel}>
          Cloud providers
        </Text>
        <Card padded={false} style={styles.listGroup}>
          {TOOL_IDS.filter((id) => !isLocalDeviceTool(id)).map((toolId) => {
            const tool = TOOL_REGISTRY[toolId];
            const connected = connectedIds.has(toolId);
            const connectedTool = subs.tools.find((t) => t.toolId === toolId);
            const enabledCount = connectedTool
              ? getRoutableModels({
                  modelsAvailable: connectedTool.modelsAvailable,
                  enabledModels: connectedTool.enabledModels,
                }).length
              : 0;
            const setup = getProviderSetup(toolId);
            return (
              <ListRow
                key={toolId}
                title={tool.name}
                subtitle={
                  connected
                    ? `${enabledCount} of ${connectedTool?.modelsAvailable.length ?? tool.models.length} models enabled`
                    : setup?.proBadge ?? "Tap to set up with API key"
                }
                onPress={() => openTool(toolId, connected)}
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
      </ScrollView>

      <ToolConnectSheet
        ref={sheetRef}
        toolId={selectedTool}
        isConnected={selectedTool ? connectedIds.has(selectedTool) : false}
        onClose={() => {
          sheetRef.current?.close();
          setSelectedTool(null);
        }}
        onConnectionChange={async () => {
          await subs.fetch();
        }}
        onSetupProvider={(toolId) => {
          router.push(`/(onboarding)/connect/${toolId}`);
        }}
      />
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  scroll: {
    paddingHorizontal: screenPaddingX,
    paddingTop: 8,
  },
  pageTitle: {
    marginBottom: 8,
  },
  sectionHint: {
    marginBottom: 16,
  },
  sectionLabel: {
    marginBottom: 8,
    marginTop: 4,
  },
  listGroup: {
    overflow: "hidden",
    marginBottom: 16,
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
  loadingWrap: {
    alignItems: "center",
    paddingVertical: 24,
    gap: 8,
  },
  errorCard: {
    marginBottom: 16,
    gap: 4,
  },
  emptyCard: {
    marginBottom: 16,
    gap: 8,
  },
});
