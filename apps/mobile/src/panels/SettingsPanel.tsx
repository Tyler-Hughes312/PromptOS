import { DevServerBanner } from "@/src/components/DevServerBanner";
import { toolDisplayName } from "@/src/lib/usageInsights";
import { useAuthStore, useGoogleStore, useSpendStore, useSubscriptionStore } from "@/src/stores";
import { useShellStore } from "@/src/stores/shellStore";
import type { ThemePreference } from "@/src/stores/themeStore";
import type { RouterPreference, ThinkingLevel } from "@promptos/shared";
import { screenPaddingX, useDockScrollPadding } from "@/src/theme/layout";
import { useTheme } from "@/src/theme/ThemeProvider";
import { radius } from "@/src/theme/tokens";
import { Button, Card, ListRow, Text } from "@/src/ui";
import { Ionicons } from "@expo/vector-icons";
import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, TextInput, View } from "react-native";

const APPEARANCE_OPTIONS: Array<{ id: ThemePreference; label: string }> = [
  { id: "system", label: "System" },
  { id: "light", label: "Light" },
  { id: "dark", label: "Dark" },
];

const ROUTER_OPTIONS: Array<{ id: RouterPreference; label: string; description: string }> = [
  { id: "auto", label: "Auto", description: "On-device when connected, otherwise cloud. Falls back offline if enabled in Tools." },
  { id: "local", label: "Local", description: "Route with on-device Llama" },
  { id: "cloud", label: "Cloud", description: "Route with a fast cloud model" },
];

const THINKING_OPTIONS: Array<{ id: ThinkingLevel; label: string; description: string }> = [
  { id: "fast", label: "Fast", description: "Cheapest models first" },
  { id: "balanced", label: "Balanced", description: "Best fit for the task" },
  { id: "deep", label: "Deep", description: "Highest capability" },
];

function formatMemberSince(iso?: string): string {
  if (!iso) return "Recently joined";
  try {
    return new Date(iso).toLocaleDateString(undefined, { month: "long", year: "numeric" });
  } catch {
    return "Recently joined";
  }
}

function initials(email?: string | null, displayName?: string): string {
  if (displayName?.trim()) {
    return displayName
      .trim()
      .split(/\s+/)
      .map((p) => p[0])
      .join("")
      .slice(0, 2)
      .toUpperCase();
  }
  const local = email?.split("@")[0] ?? "?";
  return local.slice(0, 2).toUpperCase();
}

export function SettingsPanel() {
  const { colors, preference, setPreference } = useTheme();
  const auth = useAuthStore();
  const subs = useSubscriptionStore();
  const spend = useSpendStore();
  const google = useGoogleStore();
  const setActiveTab = useShellStore((s) => s.setActiveTab);
  const [connecting, setConnecting] = useState(false);
  const [systemInstructions, setSystemInstructions] = useState(auth.profile?.systemInstructions ?? "");
  const [savingInstructions, setSavingInstructions] = useState(false);
  const scrollPad = useDockScrollPadding();

  useEffect(() => {
    setSystemInstructions(auth.profile?.systemInstructions ?? "");
  }, [auth.profile?.systemInstructions]);

  useEffect(() => {
    subs.fetch();
    google.fetchStatus();
    void spend.fetch();
  }, []);

  const connectedTools = subs.tools.filter((t) => t.isActive);
  const connectedCount = connectedTools.length;
  const defaultThinking = auth.profile?.defaultThinkingLevel ?? "balanced";
  const routerEnabled = auth.profile?.routerEnabled !== false;
  const routerPreference = auth.profile?.routerPreference ?? "auto";
  const email = auth.user?.email ?? auth.profile?.email ?? "dev@promptos.local";
  const displayName = auth.profile?.displayName ?? email.split("@")[0] ?? "User";

  const enabledModelCount = useMemo(
    () =>
      connectedTools.reduce((sum, t) => {
        const enabled = t.enabledModels ?? t.modelsAvailable;
        return sum + enabled.length;
      }, 0),
    [connectedTools],
  );

  const monthSpend = spend.data?.thisMonth.totalUSD ?? 0;
  const promptCount = spend.data?.thisMonth.promptCount ?? 0;

  const handleThinkingDefault = async (level: ThinkingLevel) => {
    await auth.updateProfile({ defaultThinkingLevel: level });
  };

  const handleRouterPreference = async (preference: RouterPreference) => {
    await auth.updateProfile({ routerPreference: preference, routerEnabled: true });
  };

  const handleRouterEnabledToggle = async () => {
    await auth.updateProfile({ routerEnabled: !routerEnabled });
  };

  const handleSaveInstructions = async () => {
    setSavingInstructions(true);
    try {
      await auth.updateProfile({ systemInstructions: systemInstructions.trim() || undefined });
    } finally {
      setSavingInstructions(false);
    }
  };

  const handleGoogleConnect = async () => {
    setConnecting(true);
    try {
      if (google.connected) await google.disconnect();
      else await google.connect();
    } finally {
      setConnecting(false);
    }
  };

  const thinkingDescription =
    THINKING_OPTIONS.find((o) => o.id === defaultThinking)?.description ?? "Best fit for the task";

  return (
    <ScrollView
      style={styles.flex}
      contentContainerStyle={[styles.scroll, { paddingBottom: scrollPad }]}
      keyboardShouldPersistTaps="always"
    >
      <Text variant="title" style={styles.pageTitle}>
        Profile
      </Text>

      <Card style={[styles.hero, { borderColor: colors.accentMuted, backgroundColor: colors.accentSoft }]}>
        <View style={[styles.avatar, { backgroundColor: colors.bgElevated, borderColor: colors.border }]}>
          <Text variant="headline" style={{ color: colors.accent }}>
            {initials(email, displayName)}
          </Text>
        </View>
        <Text variant="title" style={styles.heroName}>
          {displayName}
        </Text>
        <Text variant="bodySecondary">{email}</Text>
        <Text variant="captionMuted" style={styles.memberSince}>
          Member since {formatMemberSince(auth.profile?.createdAt)}
        </Text>
      </Card>

      <View style={styles.statsRow}>
        <Pressable
          style={[styles.statCard, { backgroundColor: colors.bgElevated, borderColor: colors.borderSubtle }]}
          onPress={() => setActiveTab("tools")}
        >
          <Ionicons name="grid-outline" size={18} color={colors.accent} />
          <Text variant="headline">{connectedCount}</Text>
          <Text variant="captionMuted">Providers</Text>
        </Pressable>
        <Pressable
          style={[styles.statCard, { backgroundColor: colors.bgElevated, borderColor: colors.borderSubtle }]}
          onPress={() => setActiveTab("spend")}
        >
          <Ionicons name="bar-chart-outline" size={18} color={colors.accent} />
          <Text variant="headline">${monthSpend.toFixed(2)}</Text>
          <Text variant="captionMuted">This month</Text>
        </Pressable>
        <View style={[styles.statCard, { backgroundColor: colors.bgElevated, borderColor: colors.borderSubtle }]}>
          <Ionicons name="flash-outline" size={18} color={colors.accent} />
          <Text variant="headline" style={{ textTransform: "capitalize" }}>
            {defaultThinking}
          </Text>
          <Text variant="captionMuted">Thinking</Text>
        </View>
      </View>

      <Card style={styles.summary}>
        <View style={styles.summaryHeader}>
          <Ionicons name="sparkles-outline" size={18} color={colors.accent} />
          <Text variant="headline">Your setup</Text>
        </View>
        <Text variant="bodySecondary">
          {connectedCount === 0
            ? "No providers connected yet. Add one in Tools to start routing prompts."
            : `${connectedCount} provider${connectedCount === 1 ? "" : "s"} connected with ${enabledModelCount} model${enabledModelCount === 1 ? "" : "s"} enabled. Default thinking is ${defaultThinking} — ${thinkingDescription.toLowerCase()}.`}
          {promptCount > 0 ? ` ${promptCount} prompts sent this month.` : ""}
        </Text>
        {connectedCount > 0 ? (
          <Text variant="captionMuted" style={{ marginTop: 8 }}>
            Active: {connectedTools.map((t) => toolDisplayName(t.toolId)).join(" · ")}
          </Text>
        ) : null}
        <Button label="Manage tools" variant="secondary" onPress={() => setActiveTab("tools")} style={{ marginTop: 12 }} />
      </Card>

      <Text variant="caption" style={styles.sectionLabel}>
        System instructions
      </Text>
      <Card style={styles.group}>
        <Text variant="bodySecondary" style={{ marginBottom: 10 }}>
          Custom instructions prepended to every routed prompt — tone, role, formatting preferences, and more.
        </Text>
        <TextInput
          value={systemInstructions}
          onChangeText={setSystemInstructions}
          onBlur={() => void handleSaveInstructions()}
          placeholder="e.g. You are a concise technical assistant. Always use bullet points for lists."
          placeholderTextColor={colors.textMuted}
          multiline
          textAlignVertical="top"
          style={[
            styles.instructionsInput,
            {
              color: colors.text,
              backgroundColor: colors.bgComposer,
              borderColor: colors.borderSubtle,
            },
          ]}
        />
        <View style={styles.instructionsFooter}>
          <Text variant="captionMuted">{systemInstructions.length}/8000</Text>
          {savingInstructions ? <ActivityIndicator size="small" color={colors.accent} /> : null}
        </View>
      </Card>

      <Text variant="caption" style={styles.sectionLabel}>
        Integrations
      </Text>
      <Card padded={false} style={styles.group}>
        <ListRow
          title="Google Workspace"
          subtitle={
            google.connected
              ? `Connected · ${google.email ?? "account linked"}`
              : "Create Docs, Slides & Sheets from chat"
          }
          onPress={() => void handleGoogleConnect()}
          right={connecting || google.isLoading ? <ActivityIndicator color={colors.accent} size="small" /> : undefined}
        />
      </Card>

      <Text variant="caption" style={styles.sectionLabel}>
        Routing bot
      </Text>
      <Card style={styles.group}>
        <Pressable
          onPress={() => void handleRouterEnabledToggle()}
          style={[styles.thinkingRow, { borderColor: colors.borderSubtle, backgroundColor: colors.bgComposer }]}
        >
          <View style={styles.thinkingText}>
            <Text variant="body">Smart routing</Text>
            <Text variant="captionMuted">
              {routerEnabled
                ? "LLM picks intent, action, and model from your connected tools"
                : "Keyword classifier only (legacy routing)"}
            </Text>
          </View>
          <Ionicons
            name={routerEnabled ? "toggle" : "toggle-outline"}
            size={28}
            color={routerEnabled ? colors.accent : colors.textMuted}
          />
        </Pressable>
        {routerEnabled ? (
          <View style={[styles.thinkingCol, { marginTop: 10 }]}>
            {ROUTER_OPTIONS.map((opt) => {
              const active = routerPreference === opt.id;
              return (
                <Pressable
                  key={opt.id}
                  onPress={() => void handleRouterPreference(opt.id)}
                  style={[
                    styles.thinkingRow,
                    {
                      backgroundColor: active ? colors.accentSoft : colors.bgComposer,
                      borderColor: active ? colors.accent : colors.borderSubtle,
                    },
                  ]}
                >
                  <View style={styles.thinkingText}>
                    <Text variant="body" style={{ color: active ? colors.accent : colors.text }}>
                      {opt.label}
                    </Text>
                    <Text variant="captionMuted">{opt.description}</Text>
                  </View>
                  {active ? <Ionicons name="checkmark-circle" size={20} color={colors.accent} /> : null}
                </Pressable>
              );
            })}
          </View>
        ) : null}
      </Card>

      <Text variant="caption" style={styles.sectionLabel}>
        Default thinking level
      </Text>
      <Card style={styles.group}>
        <Text variant="bodySecondary" style={{ marginBottom: 10 }}>
          New messages start at this level unless you change it in the composer.
        </Text>
        <View style={styles.thinkingCol}>
          {THINKING_OPTIONS.map((opt) => {
            const active = defaultThinking === opt.id;
            return (
              <Pressable
                key={opt.id}
                onPress={() => void handleThinkingDefault(opt.id)}
                style={[
                  styles.thinkingRow,
                  {
                    backgroundColor: active ? colors.accentSoft : colors.bgComposer,
                    borderColor: active ? colors.accent : colors.borderSubtle,
                  },
                ]}
              >
                <View style={styles.thinkingText}>
                  <Text variant="body" style={{ color: active ? colors.accent : colors.text }}>
                    {opt.label}
                  </Text>
                  <Text variant="captionMuted">{opt.description}</Text>
                </View>
                {active ? <Ionicons name="checkmark-circle" size={20} color={colors.accent} /> : null}
              </Pressable>
            );
          })}
        </View>
      </Card>

      <Text variant="caption" style={styles.sectionLabel}>
        Appearance
      </Text>
      <Card style={styles.group}>
        <View style={styles.segmentRow}>
          {APPEARANCE_OPTIONS.map((opt) => {
            const active = preference === opt.id;
            return (
              <Pressable
                key={opt.id}
                onPress={() => void setPreference(opt.id)}
                style={[
                  styles.segment,
                  {
                    backgroundColor: active ? colors.accentSoft : colors.bgComposer,
                    borderColor: active ? colors.accent : colors.borderSubtle,
                  },
                ]}
              >
                <Text variant="caption" style={{ color: active ? colors.accent : colors.textSecondary }}>
                  {opt.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </Card>

      {__DEV__ ? (
        <>
          <Text variant="caption" style={styles.sectionLabel}>
            Developer
          </Text>
          <DevServerBanner />
        </>
      ) : null}

      <Text variant="caption" style={styles.sectionLabel}>
        Security
      </Text>
      <Card style={styles.group}>
        <View style={styles.securityRow}>
          <Ionicons name="shield-checkmark-outline" size={20} color={colors.accent} />
          <Text variant="bodySecondary" style={styles.securityText}>
            API keys are encrypted with AES-256-GCM on the server and never stored on this device.
          </Text>
        </View>
      </Card>

      <Button label="Sign out" variant="danger" onPress={() => void auth.logout()} style={styles.signOut} />
      {google.error ? (
        <Text variant="caption" style={{ color: colors.danger, marginTop: 8, textAlign: "center" }}>
          {google.error}
        </Text>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  scroll: {
    paddingHorizontal: screenPaddingX,
    paddingTop: 8,
    gap: 4,
  },
  pageTitle: {
    marginBottom: 12,
  },
  hero: {
    alignItems: "center",
    paddingVertical: 20,
    marginBottom: 8,
    gap: 4,
  },
  avatar: {
    width: 64,
    height: 64,
    borderRadius: 32,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 8,
  },
  heroName: {
    textAlign: "center",
  },
  memberSince: {
    marginTop: 4,
  },
  statsRow: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 8,
  },
  statCard: {
    flex: 1,
    borderRadius: radius.lg,
    borderWidth: 1,
    padding: 12,
    alignItems: "center",
    gap: 4,
    minHeight: 88,
  },
  summary: {
    marginBottom: 8,
    gap: 4,
  },
  summaryHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 4,
  },
  sectionLabel: {
    marginBottom: 8,
    marginTop: 12,
    textTransform: "none",
  },
  group: {
    marginBottom: 4,
    overflow: "hidden",
  },
  segmentRow: {
    flexDirection: "row",
    gap: 8,
  },
  segment: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: radius.md,
    borderWidth: 1,
    alignItems: "center",
  },
  thinkingCol: {
    gap: 8,
  },
  thinkingRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 12,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  thinkingText: {
    flex: 1,
    gap: 2,
  },
  instructionsInput: {
    minHeight: 120,
    maxHeight: 200,
    borderWidth: 1,
    borderRadius: radius.md,
    padding: 12,
    fontSize: 15,
    lineHeight: 22,
  },
  instructionsFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 8,
  },
  securityRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
  },
  securityText: {
    flex: 1,
    lineHeight: 22,
  },
  signOut: {
    marginTop: 16,
    marginBottom: 8,
  },
});
