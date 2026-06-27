import { StyleSheet, Text, View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
import { useIsCompactScreen, useMobileLayout } from "../theme/layout";
import { colors } from "../theme/tokens";
import { typography } from "../theme/typography";

interface AppHeaderProps {
  connectedCount: number;
  isStreaming: boolean;
}

export function AppHeader({ connectedCount, isStreaming }: AppHeaderProps) {
  const compact = useIsCompactScreen();
  const mobile = useMobileLayout();

  return (
    <Animated.View entering={FadeInDown.springify()} style={[styles.wrap, (compact || mobile) && styles.wrapCompact]}>
      <View style={styles.topRow}>
        <View style={styles.brandCol}>
          <Text style={[styles.logo, (compact || mobile) && styles.logoCompact]}>PromptOS</Text>
          {!mobile && (
            <Text style={[styles.tagline, compact && styles.taglineCompact]}>Intelligent routing layer</Text>
          )}
        </View>
        <View style={styles.statusCol}>
          <View style={styles.statusRow}>
            <View style={[styles.statusDot, isStreaming && styles.statusLive]} />
            <Text style={styles.statusText}>{isStreaming ? "ROUTING" : "IDLE"}</Text>
          </View>
          <Text style={styles.toolsCount}>{connectedCount} linked</Text>
        </View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    marginBottom: 12,
    marginTop: 2,
  },
  wrapCompact: {
    marginBottom: 4,
  },
  topRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 12,
  },
  brandCol: {
    flex: 1,
    minWidth: 0,
  },
  logo: {
    ...typography.displayXL,
    fontSize: 30,
  },
  logoCompact: {
    fontSize: 24,
  },
  tagline: {
    ...typography.monoSmall,
    marginTop: 2,
    color: colors.textSecondary,
  },
  taglineCompact: {
    fontSize: 9,
  },
  statusCol: {
    alignItems: "flex-end",
    gap: 4,
  },
  statusRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: colors.surfaceGlass,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.border,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.textMuted,
  },
  statusLive: {
    backgroundColor: colors.signal,
    shadowColor: colors.signal,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 1,
    shadowRadius: 4,
  },
  statusText: {
    ...typography.monoSmall,
    fontSize: 9,
    color: colors.signal,
  },
  toolsCount: {
    ...typography.monoSmall,
    fontSize: 9,
  },
});
