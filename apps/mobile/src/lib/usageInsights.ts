import { TOOL_REGISTRY, type ToolId } from "@promptos/shared";

export interface SpendAnalytics {
  thisMonth: {
    totalUSD: number;
    byTool: Record<string, number>;
    promptCount?: number;
  };
  history: Array<{ date: string; costUSD: number }>;
  wastedSpend: string[];
}

export function toolDisplayName(toolId: string): string {
  const id = toolId as ToolId;
  return TOOL_REGISTRY[id]?.name ?? toolId;
}

export function getTopTool(byTool: Record<string, number>): { toolId: string; costUSD: number; share: number } | null {
  const entries = Object.entries(byTool).filter(([, v]) => v > 0);
  if (entries.length === 0) return null;
  entries.sort((a, b) => b[1] - a[1]);
  const total = entries.reduce((sum, [, v]) => sum + v, 0);
  const [toolId, costUSD] = entries[0]!;
  return { toolId, costUSD, share: total > 0 ? costUSD / total : 0 };
}

export function fillDailyHistory(
  history: Array<{ date: string; costUSD: number }>,
  days = 14,
): Array<{ date: string; costUSD: number; label: string }> {
  const byDate = new Map(history.map((h) => [h.date, h.costUSD]));
  const result: Array<{ date: string; costUSD: number; label: string }> = [];
  const today = new Date();

  for (let offset = days - 1; offset >= 0; offset -= 1) {
    const d = new Date(today);
    d.setDate(today.getDate() - offset);
    const date = d.toISOString().slice(0, 10);
    result.push({
      date,
      costUSD: byDate.get(date) ?? 0,
      label: d.toLocaleDateString(undefined, { month: "short", day: "numeric" }),
    });
  }

  return result;
}

export function avgCostPerPrompt(totalUSD: number, promptCount: number): number {
  if (promptCount <= 0) return 0;
  return totalUSD / promptCount;
}

export function getWeekTrend(history: Array<{ date: string; costUSD: number }>): {
  thisWeekUSD: number;
  lastWeekUSD: number;
  deltaPct: number | null;
} {
  const now = new Date();
  const dayMs = 86400000;
  let thisWeekUSD = 0;
  let lastWeekUSD = 0;

  for (const point of history) {
    const d = new Date(point.date);
    const daysAgo = Math.floor((now.getTime() - d.getTime()) / dayMs);
    if (daysAgo >= 0 && daysAgo < 7) thisWeekUSD += point.costUSD;
    else if (daysAgo >= 7 && daysAgo < 14) lastWeekUSD += point.costUSD;
  }

  let deltaPct: number | null = null;
  if (lastWeekUSD > 0) {
    deltaPct = ((thisWeekUSD - lastWeekUSD) / lastWeekUSD) * 100;
  } else if (thisWeekUSD > 0) {
    deltaPct = 100;
  }

  return { thisWeekUSD, lastWeekUSD, deltaPct };
}

export function buildUsageInsight(
  data: SpendAnalytics,
): string {
  const { totalUSD, byTool, promptCount = 0 } = data.thisMonth;
  const top = getTopTool(byTool);
  const { deltaPct } = getWeekTrend(data.history);

  if (totalUSD === 0 && promptCount === 0) {
    return "Send your first prompt to see how PromptOS routes across your connected tools.";
  }

  if (top && top.share >= 0.6) {
    return `${toolDisplayName(top.toolId)} handled ${Math.round(top.share * 100)}% of this month's spend — your primary route for most tasks.`;
  }

  if (data.wastedSpend.length > 0) {
    const names = data.wastedSpend.map(toolDisplayName).join(", ");
    return `Spend is spread across active tools, but ${names} ${data.wastedSpend.length === 1 ? "hasn't" : "haven't"} been used yet this month.`;
  }

  if (deltaPct !== null && deltaPct <= -15) {
    return `Usage cost is down ${Math.abs(Math.round(deltaPct))}% vs last week — routing is staying efficient.`;
  }

  if (deltaPct !== null && deltaPct >= 20) {
    return `Usage is up ${Math.round(deltaPct)}% vs last week. Check which models are enabled in Tools.`;
  }

  if (promptCount > 0) {
    const avg = avgCostPerPrompt(totalUSD, promptCount);
    return `${promptCount} prompt${promptCount === 1 ? "" : "s"} this month at about $${avg.toFixed(4)} each on average.`;
  }

  return "Your connected tools are sharing the load evenly this month.";
}
