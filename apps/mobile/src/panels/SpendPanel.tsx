import { UsageBreakdownList } from "@/src/components/UsageBreakdownList";
import { UsageTrendChart } from "@/src/components/UsageTrendChart";
import {
  avgCostPerPrompt,
  buildUsageInsight,
  getTopTool,
  getWeekTrend,
  toolDisplayName,
  type SpendAnalytics,
} from "@/src/lib/usageInsights";
import { useShellStore } from "@/src/stores/shellStore";
import { useSpendStore } from "@/src/stores";
import { screenPaddingX, useDockScrollPadding } from "@/src/theme/layout";
import { useTheme } from "@/src/theme/ThemeProvider";
import { radius } from "@/src/theme/tokens";
import { Button, Card, Text } from "@/src/ui";
import { Ionicons } from "@expo/vector-icons";
import { useEffect } from "react";
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, View } from "react-native";

function StatTile({
  label,
  value,
  hint,
}: {
  label: string;
  value: string;
  hint?: string;
}) {
  const { colors } = useTheme();
  return (
    <View style={[styles.statTile, { backgroundColor: colors.bgComposer, borderColor: colors.borderSubtle }]}>
      <Text variant="captionMuted">{label}</Text>
      <Text variant="headline">{value}</Text>
      {hint ? <Text variant="captionMuted">{hint}</Text> : null}
    </View>
  );
}

export function SpendPanel() {
  const spend = useSpendStore();
  const setActiveTab = useShellStore((s) => s.setActiveTab);
  const { colors } = useTheme();
  const scrollPad = useDockScrollPadding();

  useEffect(() => {
    void spend.fetch();
  }, []);

  const data = spend.data as SpendAnalytics | null;
  const totalUSD = data?.thisMonth.totalUSD ?? 0;
  const promptCount = data?.thisMonth.promptCount ?? 0;
  const byTool = data?.thisMonth.byTool ?? {};
  const insight = data ? buildUsageInsight(data) : "";
  const top = getTopTool(byTool);
  const { deltaPct } = data ? getWeekTrend(data.history) : { deltaPct: null };
  const avg = avgCostPerPrompt(totalUSD, promptCount);

  return (
    <ScrollView
      style={styles.flex}
      contentContainerStyle={[styles.scroll, { paddingBottom: scrollPad }]}
      keyboardShouldPersistTaps="always"
      refreshControl={
        <RefreshControl
          refreshing={false}
          onRefresh={() => void spend.fetch()}
          tintColor={colors.accent}
        />
      }
    >
      <Text variant="title" style={styles.pageTitle}>
        Usage
      </Text>
      <Text variant="bodySecondary" style={styles.lead}>
        Reflect on how PromptOS routes your prompts and what each provider costs.
      </Text>

      {!data && !spend.error ? (
        <View style={styles.loading}>
          <ActivityIndicator color={colors.accent} />
          <Text variant="bodySecondary">Loading usage…</Text>
        </View>
      ) : spend.error && !data ? (
        <Card style={styles.emptyCard}>
          <Text variant="headline">Could not load usage</Text>
          <Text variant="bodySecondary">{spend.error}</Text>
          <Button label="Retry" onPress={() => void spend.fetch()} style={{ marginTop: 12 }} />
        </Card>
      ) : data ? (
        <>
          <Card style={[styles.hero, { borderColor: colors.accentMuted, backgroundColor: colors.accentSoft }]}>
            <Text variant="caption" style={{ color: colors.accent }}>
              This month
            </Text>
            <Text variant="title" style={styles.heroTotal}>
              ${totalUSD.toFixed(2)}
            </Text>
            <View style={styles.statRow}>
              <StatTile
                label="Prompts"
                value={String(promptCount)}
                hint={promptCount === 0 ? "Start chatting" : undefined}
              />
              <StatTile
                label="Avg / prompt"
                value={promptCount > 0 ? `$${avg.toFixed(4)}` : "—"}
              />
              <StatTile
                label="Top provider"
                value={top ? toolDisplayName(top.toolId).split(" ")[0] ?? top.toolId : "—"}
                hint={top ? `${Math.round(top.share * 100)}% share` : undefined}
              />
            </View>
            {deltaPct !== null ? (
              <View style={styles.trendRow}>
                <Ionicons
                  name={deltaPct >= 0 ? "trending-up" : "trending-down"}
                  size={16}
                  color={deltaPct >= 0 ? colors.warning : colors.success}
                />
                <Text variant="caption" style={{ color: colors.textSecondary }}>
                  {deltaPct >= 0 ? "+" : ""}
                  {Math.round(deltaPct)}% vs prior 7 days
                </Text>
              </View>
            ) : null}
          </Card>

          <Card style={styles.insight}>
            <View style={styles.insightHeader}>
              <Ionicons name="bulb-outline" size={18} color={colors.accent} />
              <Text variant="headline">Insight</Text>
            </View>
            <Text variant="bodySecondary">{insight}</Text>
          </Card>

          <UsageTrendChart history={data.history} />

          <View style={styles.sectionGap} />
          <UsageBreakdownList byTool={byTool} totalUSD={totalUSD} />

          {data.wastedSpend.length > 0 ? (
            <Card style={[styles.warnCard, { borderColor: colors.warning, backgroundColor: colors.bgElevated }]}>
              <View style={styles.insightHeader}>
                <Ionicons name="alert-circle-outline" size={18} color={colors.warning} />
                <Text variant="headline">Unused this month</Text>
              </View>
              <Text variant="bodySecondary" style={{ marginBottom: 12 }}>
                {data.wastedSpend.map(toolDisplayName).join(", ")}{" "}
                {data.wastedSpend.length === 1 ? "is" : "are"} connected but haven't routed any prompts yet.
                Disable unused models or disconnect to simplify routing.
              </Text>
              <Button label="Review tools" variant="secondary" onPress={() => setActiveTab("tools")} />
            </Card>
          ) : null}

          {totalUSD === 0 && promptCount === 0 ? (
            <Card style={styles.emptyCard}>
              <Text variant="headline">No usage yet</Text>
              <Text variant="bodySecondary">
                Connect a provider in Tools, send a message, and your spend breakdown will appear here.
              </Text>
              <Button label="Open Tools" onPress={() => setActiveTab("tools")} style={{ marginTop: 12 }} />
            </Card>
          ) : null}
        </>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  scroll: {
    paddingHorizontal: screenPaddingX,
    paddingTop: 8,
    gap: 12,
  },
  pageTitle: {
    marginBottom: 4,
  },
  lead: {
    marginBottom: 8,
    lineHeight: 22,
  },
  loading: {
    alignItems: "center",
    paddingVertical: 48,
    gap: 12,
  },
  hero: {
    gap: 4,
  },
  heroTotal: {
    fontSize: 36,
    marginBottom: 12,
  },
  statRow: {
    flexDirection: "row",
    gap: 8,
    marginTop: 4,
  },
  statTile: {
    flex: 1,
    borderRadius: radius.md,
    borderWidth: 1,
    padding: 10,
    gap: 2,
    minHeight: 72,
  },
  trendRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 12,
  },
  insight: {
    gap: 8,
  },
  insightHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  sectionGap: {
    height: 4,
  },
  warnCard: {
    gap: 8,
    marginTop: 4,
  },
  emptyCard: {
    gap: 8,
    marginTop: 4,
  },
});
