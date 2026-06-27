import { useTheme } from "@/src/theme/ThemeProvider";
import { LinearGradient } from "expo-linear-gradient";
import { StyleSheet, View, type ViewProps } from "react-native";

export function GradientBackground({ children, style, ...props }: ViewProps) {
  const { colors } = useTheme();

  return (
    <View style={[styles.root, style]} {...props}>
      <LinearGradient
        colors={[colors.gradientTop, colors.bg, colors.gradientBottom]}
        locations={[0, 0.55, 1]}
        style={StyleSheet.absoluteFillObject}
      />
      <View style={[styles.glow, { backgroundColor: colors.glowAccent }]} />
      <View style={styles.content}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    overflow: "hidden",
  },
  glow: {
    position: "absolute",
    width: 280,
    height: 280,
    borderRadius: 140,
    top: -80,
    right: -60,
    opacity: 0.55,
  },
  content: {
    flex: 1,
    minHeight: 0,
  },
});
