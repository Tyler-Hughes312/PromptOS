import { AgentMissionBanner } from "@/src/components/AgentMissionBanner";
import { ChatHistorySheet } from "@/src/components/ChatHistorySheet";
import { QuickActionsSheet, type QuickAction } from "@/src/components/QuickActionsSheet";
import { useChatHistory } from "@/src/hooks/useChatHistory";
import { launchAgentMission } from "@/src/lib/agentLaunch";
import { AgentPanel } from "@/src/panels/AgentPanel";
import { HomePanel } from "@/src/panels/HomePanel";
import { SettingsPanel } from "@/src/panels/SettingsPanel";
import { SpendPanel } from "@/src/panels/SpendPanel";
import { ToolsPanel } from "@/src/panels/ToolsPanel";
import {
  useAuthStore,
  usePromptStore,
  useSpendStore,
  useSubscriptionStore,
} from "@/src/stores";
import { pickComposerImage } from "@/src/lib/imageAttachments";
import { useAgentMissionStore } from "@/src/stores/agentMissionStore";
import { useShellStore, type ShellTab } from "@/src/stores/shellStore";
import { screenPaddingX, useStatusBarInset } from "@/src/theme/layout";
import { useTheme } from "@/src/theme/ThemeProvider";
import { Composer, Screen, TabBar, BrandMark } from "@/src/ui";
import BottomSheet from "@gorhom/bottom-sheet";
import { useEffect, useMemo, useRef, useCallback, type ReactNode } from "react";
import { Pressable, StyleSheet, View, Platform, useWindowDimensions } from "react-native";
import { AppIcon } from "@/src/ui/AppIcon";
import { Text } from "@/src/ui";
import { ChatKeyboardAvoidingView, KeyboardStickyView } from "@/src/lib/keyboard";

function PanelSlot({ active, children }: { active: boolean; children: ReactNode }) {
  return (
    <View style={[styles.panelSlot, !active && styles.hidden]} pointerEvents={active ? "auto" : "none"}>
      {children}
    </View>
  );
}

export function AppShell() {
  const { colors } = useTheme();
  const activeTab = useShellStore((s) => s.activeTab);
  const setActiveTab = useShellStore((s) => s.setActiveTab);
  const prompt = usePromptStore();
  const auth = useAuthStore();
  const subs = useSubscriptionStore();
  const spend = useSpendStore();
  const sheetRef = useRef<BottomSheet>(null);
  const historyRef = useRef<BottomSheet>(null);
  const isHome = activeTab === "home";
  const statusBarInset = useStatusBarInset();
  const { fetch: fetchConversations, beginNewChat } = useChatHistory();

  useEffect(() => {
    subs.fetch();
    spend.fetch();
    void fetchConversations();
  }, [fetchConversations]);

  const connectedCount = subs.tools.filter((t) => t.isActive).length;
  const profileDefaultThinking = auth.profile?.defaultThinkingLevel ?? "balanced";
  const composerThinking = prompt.thinkingLevel ?? profileDefaultThinking;

  const handleAttachImage = useCallback(async () => {
    const attachment = await pickComposerImage();
    if (attachment) prompt.addAttachment(attachment);
  }, [prompt]);

  const runningMissionCount = useAgentMissionStore((s) =>
    s.missions.filter((m) => m.status === "running" || m.isExecuting).length,
  );
  const { width } = useWindowDimensions();
  const isWideWeb = Platform.OS === "web" && width >= 900;

  const quickActions = useMemo((): QuickAction[] => [
      { id: "agent", label: "Agent", icon: "compass-outline", onPress: () => void launchAgentMission({ setActiveTab }) },
      { id: "usage", label: "Usage", icon: "bar-chart-outline", onPress: () => setActiveTab("spend") },
      { id: "doc", label: "Google Doc", icon: "document-text-outline", onPress: () => prompt.setPrompt("Create a Google Doc about ") },
      { id: "slides", label: "Slides", icon: "easel-outline", onPress: () => prompt.setPrompt("Create a Google Slides presentation about ") },
      { id: "sheet", label: "Sheet", icon: "grid-outline", onPress: () => prompt.setPrompt("Create a Google Sheet with ") },
      { id: "photo", label: "Attach photo", icon: "image-outline", onPress: () => void handleAttachImage() },
      { id: "clear", label: "New chat", icon: "refresh-outline", onPress: () => void beginNewChat() },
    ],
    [prompt, setActiveTab, handleAttachImage, beginNewChat],
  );

  return (
    <Screen edgeToEdge>
      <View style={[styles.root, isWideWeb && styles.rootWide]}>
        <View style={[styles.frame, { paddingTop: statusBarInset }, isWideWeb && styles.frameWideRow]}>
          {isWideWeb ? (
            <TabBar connectedCount={connectedCount} runningMissionCount={runningMissionCount} />
          ) : null}
          <View style={styles.mainColumn}>
            {isHome ? (
              <View style={styles.homeHeader}>
                <View style={styles.chatHeader}>
                  <Pressable
                    onPress={() => historyRef.current?.expand()}
                    style={[styles.headerBtn, { backgroundColor: colors.bgElevated, borderColor: colors.borderSubtle }]}
                    accessibilityLabel="Chat history"
                  >
                    <AppIcon name="time-outline" size={20} color={colors.text} />
                  </Pressable>
                  {prompt.messages.length === 0 ? (
                    <View style={styles.headerCenter}>
                      <BrandMark size="sm" />
                    </View>
                  ) : (
                    <Text variant="captionMuted" style={styles.headerTitle} numberOfLines={1}>
                      Conversation
                    </Text>
                  )}
                  <Pressable
                    onPress={() => void beginNewChat()}
                    style={[styles.headerBtn, { backgroundColor: colors.bgElevated, borderColor: colors.borderSubtle }]}
                    accessibilityLabel="New chat"
                  >
                    <AppIcon name="create-outline" size={20} color={colors.text} />
                  </Pressable>
                </View>
                <AgentMissionBanner />
              </View>
            ) : null}

            {isHome ? (
              <ChatKeyboardAvoidingView>
                <View style={styles.panelArea}>
                  <HomePanel />
                </View>
                <KeyboardStickyView offset={{ closed: 0, opened: 0 }}>
                  <View style={[styles.composerWrap, { borderTopColor: colors.borderSubtle }]}>
                    <Composer
                      value={prompt.prompt}
                      onChange={prompt.setPrompt}
                      onSubmit={() => prompt.submit()}
                      isLoading={prompt.isStreaming}
                      onOpenActions={() => sheetRef.current?.expand()}
                      onAddImage={() => void handleAttachImage()}
                      thinkingLevel={composerThinking}
                      onThinkingLevelChange={prompt.setThinkingLevel}
                      attachments={prompt.pendingAttachments}
                      onRemoveAttachment={prompt.removeAttachment}
                    />
                  </View>
                </KeyboardStickyView>
              </ChatKeyboardAvoidingView>
            ) : (
              <View style={styles.panelArea}>
                <PanelSlot active={activeTab === "tools"}>
                  <ToolsPanel />
                </PanelSlot>
                <PanelSlot active={activeTab === "spend"}>
                  <SpendPanel />
                </PanelSlot>
                <PanelSlot active={activeTab === "agent"}>
                  <AgentPanel />
                </PanelSlot>
                <PanelSlot active={activeTab === "settings"}>
                  <SettingsPanel />
                </PanelSlot>
              </View>
            )}

            {!isWideWeb ? (
              <TabBar connectedCount={connectedCount} runningMissionCount={runningMissionCount} />
            ) : null}
          </View>
        </View>
      </View>

      <QuickActionsSheet
        ref={sheetRef}
        actions={quickActions}
        onClose={() => sheetRef.current?.close()}
      />

      <ChatHistorySheet ref={historyRef} onClose={() => historyRef.current?.close()} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  rootWide: {
    alignItems: "center",
    backgroundColor: "transparent",
  },
  frame: {
    flex: 1,
    minHeight: 0,
    width: "100%",
  },
  frameWide: {
    maxWidth: 960,
    borderLeftWidth: StyleSheet.hairlineWidth,
    borderRightWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(128,128,128,0.2)",
  },
  frameWideRow: {
    flexDirection: "row",
    maxWidth: 1048,
    width: "100%",
  },
  mainColumn: {
    flex: 1,
    minHeight: 0,
    minWidth: 0,
  },
  homeHeader: {
    paddingHorizontal: screenPaddingX,
    paddingTop: 4,
    paddingBottom: 8,
    minHeight: 40,
    justifyContent: "center",
  },
  chatHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  headerBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: {
    flex: 1,
    textAlign: "center",
  },
  headerCenter: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  panelArea: {
    flex: 1,
    minHeight: 0,
    position: "relative",
  },
  panelSlot: {
    ...StyleSheet.absoluteFillObject,
  },
  hidden: {
    ...StyleSheet.absoluteFillObject,
    opacity: 0,
  },
  composerWrap: {
    paddingHorizontal: screenPaddingX,
    paddingTop: 8,
    paddingBottom: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
