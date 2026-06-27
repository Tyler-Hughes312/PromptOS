import { useTheme } from "@/src/theme/ThemeProvider";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { ActivityIndicator, Pressable, StyleSheet } from "react-native";

interface IconButtonProps {
  icon: keyof typeof Ionicons.glyphMap;
  onPress?: () => void;
  disabled?: boolean;
  loading?: boolean;
  size?: number;
  variant?: "filled" | "ghost" | "soft";
}

export function IconButton({
  icon,
  onPress,
  disabled,
  loading,
  size = 20,
  variant = "ghost",
}: IconButtonProps) {
  const { colors } = useTheme();
  const filled = variant === "filled";

  const inner = loading ? (
    <ActivityIndicator size="small" color={filled ? "#FFF" : colors.text} />
  ) : (
    <Ionicons
      name={icon}
      size={size}
      color={filled ? "#FFFFFF" : colors.textSecondary}
    />
  );

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        styles.btn,
        variant === "soft" && { backgroundColor: colors.accentSoft },
        variant === "ghost" && { backgroundColor: "transparent" },
        { opacity: disabled ? 0.4 : pressed ? 0.85 : 1 },
      ]}
    >
      {filled ? (
        <LinearGradient
          colors={[colors.accentGradientStart, colors.accentGradientEnd]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.gradient}
        >
          {inner}
        </LinearGradient>
      ) : (
        inner
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  btn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  gradient: {
    width: "100%",
    height: "100%",
    alignItems: "center",
    justifyContent: "center",
  },
});
