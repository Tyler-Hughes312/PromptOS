import { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import { useTheme } from "@/src/theme/ThemeProvider";
import { Text } from "@/src/ui";

interface AssistantLoadingProps {
  label: string;
}

function LoadingDot({ delay }: { delay: number }) {
  const { colors } = useTheme();
  const opacity = useSharedValue(0.35);

  useEffect(() => {
    opacity.value = withDelay(
      delay,
      withRepeat(
        withSequence(
          withTiming(1, { duration: 360, easing: Easing.inOut(Easing.ease) }),
          withTiming(0.35, { duration: 360, easing: Easing.inOut(Easing.ease) }),
        ),
        -1,
        false,
      ),
    );
  }, [delay, opacity]);

  const style = useAnimatedStyle(() => ({ opacity: opacity.value }));

  return (
    <Animated.View
      style={[styles.dot, { backgroundColor: colors.textMuted }, style]}
    />
  );
}

export function AssistantLoading({ label }: AssistantLoadingProps) {
  const { colors } = useTheme();

  return (
    <View style={styles.wrap}>
      <View style={styles.dots}>
        <LoadingDot delay={0} />
        <LoadingDot delay={140} />
        <LoadingDot delay={280} />
      </View>
      <Text variant="bodySecondary" style={{ color: colors.textSecondary }}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 4,
  },
  dots: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },
});
