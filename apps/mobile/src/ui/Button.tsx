import { useTheme } from "@/src/theme/ThemeProvider";
import { radius } from "@/src/theme/tokens";
import { useTypography } from "@/src/theme/useTypography";
import { LinearGradient } from "expo-linear-gradient";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  type PressableProps,
  type StyleProp,
  View,
  type ViewStyle,
} from "react-native";
import { Text } from "./Text";

type Variant = "primary" | "secondary" | "ghost" | "danger";

interface ButtonProps extends Omit<PressableProps, "style"> {
  label: string;
  variant?: Variant;
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function Button({ label, variant = "primary", loading, disabled, style, ...props }: ButtonProps) {
  const { colors } = useTheme();
  const typography = useTypography();

  const textColor =
    variant === "primary"
      ? "#FFFFFF"
      : variant === "danger"
        ? colors.danger
        : colors.text;

  const borderColor =
    variant === "secondary" ? colors.border : "transparent";

  const bg =
    variant === "secondary"
      ? colors.bgElevated
      : variant === "danger"
        ? colors.dangerSoft
        : variant === "ghost"
          ? "transparent"
          : undefined;

  const content = loading ? (
    <ActivityIndicator color={textColor} />
  ) : (
    <Text style={[typography.headline, { color: textColor, fontSize: 16 }]}>{label}</Text>
  );

  return (
    <Pressable
      style={({ pressed }) => [
        styles.base,
        bg ? { backgroundColor: bg, borderColor } : { borderColor },
        { opacity: disabled || loading ? 0.5 : pressed ? 0.88 : 1 },
        style,
      ]}
      disabled={disabled || loading}
      {...props}
    >
      {variant === "primary" ? (
        <LinearGradient
          colors={[colors.accentGradientStart, colors.accentGradientEnd]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={styles.gradient}
        >
          {content}
        </LinearGradient>
      ) : (
        <View style={styles.inner}>{content}</View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: 48,
    borderRadius: radius.md,
    borderWidth: 1,
    overflow: "hidden",
  },
  gradient: {
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 20,
  },
  inner: {
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 20,
  },
});
