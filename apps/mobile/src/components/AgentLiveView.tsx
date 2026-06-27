import type { AgentConfirmPayload } from "@promptos/shared";
import { Image, Pressable, StyleSheet, View } from "react-native";
import Animated, { FadeInRight } from "react-native-reanimated";
import { useMobileLayout } from "../theme/layout";
import { useTheme } from "@/src/theme/ThemeProvider";
import { radius } from "@/src/theme/tokens";
import { Button, Card, Text } from "@/src/ui";
import { FormattedMessage } from "./FormattedMessage";
import { Ionicons } from "@expo/vector-icons";

interface StepUpdate {
  stepId: string;
  status: string;
  result?: string;
  screenshot?: string;
}

interface AgentLiveViewProps {
  updates: StepUpdate[];
  isExecuting: boolean;
  pendingConfirmation?: AgentConfirmPayload | null;
  onConfirm?: (approved: boolean) => void;
}

function shouldFormatResult(result: string): boolean {
  return result.includes("\n") || result.length > 80;
}

function isBotBlockMessage(result?: string): boolean {
  if (!result) return false;
  const lower = result.toLowerCase();
  return lower.includes("captcha") || lower.includes("bot check") || lower.includes("blocked automated");
}

function statusIcon(status: string, colors: ReturnType<typeof useTheme>["colors"]) {
  switch (status) {
    case "completed":
      return { name: "checkmark-circle" as const, color: colors.success };
    case "failed":
      return { name: "close-circle" as const, color: colors.danger };
    case "skipped":
      return { name: "remove-circle-outline" as const, color: colors.textMuted };
    default:
      return { name: "play-circle" as const, color: colors.accent };
  }
}

export function AgentLiveView({
  updates,
  isExecuting,
  pendingConfirmation,
  onConfirm,
}: AgentLiveViewProps) {
  const mobile = useMobileLayout();
  const { colors } = useTheme();
  const latestScreenshot =
    pendingConfirmation?.screenshot ??
    [...updates].reverse().find((u) => u.screenshot)?.screenshot;

  return (
    <View style={styles.container}>
      {pendingConfirmation ? (
        <Card style={[styles.confirmCard, { borderColor: colors.accentMuted }]}>
          <Text variant="headline">Confirm before submitting</Text>
          <Text variant="bodySecondary" style={styles.confirmSummary}>
            {pendingConfirmation.summary}
          </Text>
          {latestScreenshot ? (
            <Image
              source={{ uri: `data:image/png;base64,${latestScreenshot}` }}
              style={[styles.screenshot, mobile && styles.screenshotMobile, { backgroundColor: colors.bgComposer }]}
              resizeMode="contain"
            />
          ) : null}
          <View style={styles.confirmActions}>
            <Button label="Confirm booking" onPress={() => onConfirm?.(true)} />
            <Button label="Cancel" variant="secondary" onPress={() => onConfirm?.(false)} />
          </View>
        </Card>
      ) : null}

      {latestScreenshot && !pendingConfirmation ? (
        <Card padded={false} style={styles.screenshotWrap}>
          <View style={[styles.screenshotHeader, { borderBottomColor: colors.borderSubtle }]}>
            <View style={[styles.liveDot, { backgroundColor: colors.accent }]} />
            <Text variant="caption">Live browser</Text>
          </View>
          <Image
            source={{ uri: `data:image/png;base64,${latestScreenshot}` }}
            style={[styles.screenshot, mobile && styles.screenshotMobile, { backgroundColor: colors.bgComposer }]}
            resizeMode="contain"
          />
        </Card>
      ) : null}

      <Text variant="caption" style={styles.logLabel}>
        Steps
      </Text>
      <View style={styles.log}>
        {updates.map((u, i) => {
          const icon = statusIcon(u.status, colors);
          const blocked = u.status === "failed" && isBotBlockMessage(u.result);
          return (
            <Animated.View
              key={`${u.stepId}-${i}`}
              entering={FadeInRight.delay(i * 40)}
              style={[
                styles.logItem,
                {
                  backgroundColor: blocked ? colors.dangerSoft : colors.bgElevated,
                  borderColor: blocked ? colors.danger : colors.borderSubtle,
                },
              ]}
            >
              <Ionicons name={icon.name} size={18} color={icon.color} />
              <View style={styles.logContent}>
                <Text variant="captionMuted">Step {u.stepId}</Text>
                {u.result ? (
                  shouldFormatResult(u.result) && !blocked ? (
                    <View style={styles.resultFormatted}>
                      <FormattedMessage content={u.result} compact={mobile} />
                    </View>
                  ) : (
                    <Text variant="body" style={blocked ? { color: colors.warning } : undefined}>
                      {u.result}
                    </Text>
                  )
                ) : null}
              </View>
            </Animated.View>
          );
        })}
        {isExecuting && updates.length === 0 ? (
          <View style={styles.waitingWrap}>
            <Text variant="bodySecondary">Agent starting…</Text>
          </View>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingTop: 4,
  },
  confirmCard: {
    marginBottom: 16,
    gap: 12,
    borderWidth: 1,
  },
  confirmSummary: {
    lineHeight: 20,
  },
  confirmActions: {
    gap: 8,
  },
  screenshotWrap: {
    marginBottom: 16,
    padding: 0,
    overflow: "hidden",
  },
  screenshotHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    padding: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  liveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  screenshot: {
    width: "100%",
    height: 200,
  },
  screenshotMobile: {
    height: 160,
  },
  logLabel: {
    marginBottom: 10,
  },
  log: {
    gap: 8,
  },
  logItem: {
    flexDirection: "row",
    padding: 12,
    borderRadius: radius.md,
    borderWidth: 1,
    gap: 12,
  },
  logContent: {
    flex: 1,
    minWidth: 0,
    gap: 4,
  },
  resultFormatted: {
    marginTop: 2,
  },
  waitingWrap: {
    alignItems: "center",
    padding: 32,
  },
});
