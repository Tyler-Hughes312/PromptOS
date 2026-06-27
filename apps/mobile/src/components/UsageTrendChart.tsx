import { fillDailyHistory } from "@/src/lib/usageInsights";
import { useTheme } from "@/src/theme/ThemeProvider";
import { radius } from "@/src/theme/tokens";
import { Card, Text } from "@/src/ui";
import { useWindowDimensions, StyleSheet, View } from "react-native";
import Svg, { Defs, LinearGradient, Rect, Stop, Text as SvgText } from "react-native-svg";

interface UsageTrendChartProps {
  history: Array<{ date: string; costUSD: number }>;
}

export function UsageTrendChart({ history }: UsageTrendChartProps) {
  const { colors } = useTheme();
  const { width: screenWidth } = useWindowDimensions();
  const points = fillDailyHistory(history, 14);
  const chartWidth = Math.max(screenWidth - 72, 280);
  const chartHeight = 120;
  const barGap = 6;
  const barWidth = Math.max((chartWidth - barGap * (points.length - 1)) / points.length, 8);
  const max = Math.max(...points.map((p) => p.costUSD), 0.0001);
  const total = points.reduce((s, p) => s + p.costUSD, 0);
  const hasUsage = points.some((p) => p.costUSD > 0);

  return (
    <Card>
      <Text variant="caption">Daily spend · last 14 days</Text>
      {!hasUsage ? (
        <View style={styles.empty}>
          <Text variant="bodySecondary">Send prompts to see daily spend bars here</Text>
        </View>
      ) : (
        <>
          <View style={styles.chartWrap}>
            <Svg width={chartWidth} height={chartHeight}>
              <Defs>
                <LinearGradient id="dailyBar" x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0" stopColor={colors.accent} stopOpacity="1" />
                  <Stop offset="1" stopColor={colors.accent} stopOpacity="0.35" />
                </LinearGradient>
              </Defs>
              {points.map((point, i) => {
                const height = point.costUSD > 0 ? Math.max((point.costUSD / max) * 72, 6) : 2;
                const x = i * (barWidth + barGap);
                const y = 88 - height;
                return (
                  <Rect
                    key={point.date}
                    x={x}
                    y={y}
                    width={barWidth}
                    height={height}
                    fill={point.costUSD > 0 ? "url(#dailyBar)" : colors.borderSubtle}
                    rx={4}
                  />
                );
              })}
              {points.map((point, i) => {
                if (i % 2 !== 0 && points.length > 7) return null;
                const x = i * (barWidth + barGap) + barWidth / 2;
                return (
                  <SvgText
                    key={`label-${point.date}`}
                    x={x}
                    y={108}
                    fill={colors.textMuted}
                    fontSize={9}
                    textAnchor="middle"
                  >
                    {point.label}
                  </SvgText>
                );
              })}
            </Svg>
          </View>
          <Text variant="captionMuted" style={styles.footer}>
            ${total.toFixed(4)} over this period
          </Text>
        </>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  empty: {
    paddingVertical: 20,
    alignItems: "center",
  },
  chartWrap: {
    marginTop: 12,
    overflow: "hidden",
    borderRadius: radius.md,
  },
  footer: {
    marginTop: 8,
  },
});
