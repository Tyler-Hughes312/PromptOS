import { BlurView } from "expo-blur";
import { Platform, StyleSheet, View, type ViewProps, type ViewStyle } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { colors, radius } from "../theme/tokens";

const webGlassStyle: ViewStyle = {
  backgroundColor: "rgba(12, 16, 24, 0.75)",
  ...(Platform.OS === "web" ? ({ backdropFilter: "blur(20px)" } as ViewStyle) : null),
};

interface GlassCardProps extends ViewProps {
  variant?: "default" | "signal" | "ember";
  noPadding?: boolean;
}

export function GlassCard({
  children,
  style,
  variant = "default",
  noPadding,
  ...props
}: GlassCardProps) {
  const borderColor =
    variant === "signal" ? colors.borderActive : variant === "ember" ? "rgba(255,107,53,0.3)" : colors.border;

  const content = (
    <View style={[styles.inner, noPadding && styles.noPad]}>
      {variant === "signal" && (
        <LinearGradient
          colors={[colors.signalDim, "transparent"]}
          style={styles.accentStrip}
          start={{ x: 0, y: 0 }}
          end={{ x: 0, y: 1 }}
        />
      )}
      {children}
    </View>
  );

  if (Platform.OS === "web") {
    return (
      <View style={[styles.wrapper, webGlassStyle, { borderColor }, style]} {...props}>
        {content}
      </View>
    );
  }

  return (
    <View style={[styles.wrapper, { borderColor }, style]} {...props}>
      <BlurView intensity={28} tint="dark" style={StyleSheet.absoluteFill} />
      <View style={styles.blurOverlay} />
      {content}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    borderRadius: radius.lg,
    overflow: "hidden",
    borderWidth: 1,
    backgroundColor: colors.surfaceGlass,
  },
  blurOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(12, 16, 24, 0.55)",
  },
  inner: {
    padding: 18,
    position: "relative",
  },
  noPad: {
    padding: 0,
  },
  accentStrip: {
    position: "absolute",
    left: 0,
    top: 0,
    bottom: 0,
    width: 3,
    borderTopLeftRadius: radius.lg,
    borderBottomLeftRadius: radius.lg,
  },
});
