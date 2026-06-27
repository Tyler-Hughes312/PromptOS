import { toolDisplayName } from "@/src/lib/usageInsights";
import { useTheme } from "@/src/theme/ThemeProvider";
import { radius } from "@/src/theme/tokens";
import { Card, Text } from "@/src/ui";
import { StyleSheet, View } from "react-native";
import { ToolLogo } from "./ToolLogo";
import type { ToolId } from "@promptos/shared";

interface UsageBreakdownListProps {
  byTool: Record<string, number>;
  totalUSD: number;
}

export function UsageBreakdownList({ byTool, totalUSD }: UsageBreakdownListProps) {
  const { colors } = useTheme();
  const entries = Object.entries(byTool)
    .filter(([, cost]) => cost > 0)
    .sort((a, b) => b[1] - a[1]);

  if (entries.length === 0) return null;

  return (
    <Card padded={false} style={styles.card}>
      <View style={styles.header}>
        <Text variant="headline">By provider</Text>
        <Text variant="captionMuted">${totalUSD.toFixed(4)} total</Text>
      </View>
      {entries.map(([toolId, cost], index) => {
        const share = totalUSD > 0 ? cost / totalUSD : 0;
        const isLast = index === entries.length - 1;
        return (
          <View
            key={toolId}
            style={[
              styles.row,
              !isLast && { borderBottomColor: colors.borderSubtle, borderBottomWidth: StyleSheet.hairlineWidth },
            ]}
          >
            <ToolLogo toolId={toolId as ToolId} size={32} />
            <View style={styles.rowBody}>
              <View style={styles.rowTop}>
                <Text variant="body">{toolDisplayName(toolId)}</Text>
                <Text variant="mono">${cost.toFixed(4)}</Text>
              </View>
              <View style={[styles.track, { backgroundColor: colors.borderSubtle }]}>
                <View
                  style={[
                    styles.fill,
                    { width: `${Math.round(share * 100)}%`, backgroundColor: colors.accent },
                  ]}
                />
              </View>
              <Text variant="captionMuted">{Math.round(share * 100)}% of spend</Text>
            </View>
          </View>
        );
      })}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    overflow: "hidden",
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 8,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  rowBody: {
    flex: 1,
    gap: 6,
  },
  rowTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  track: {
    height: 4,
    borderRadius: radius.full,
    overflow: "hidden",
  },
  fill: {
    height: "100%",
    borderRadius: radius.full,
    minWidth: 4,
  },
});
