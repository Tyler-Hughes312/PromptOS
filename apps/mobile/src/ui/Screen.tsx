import { GradientBackground } from "@/src/components/GradientBackground";
import { type ReactNode } from "react";
import { StyleSheet, View, type ViewProps } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

interface ScreenProps extends ViewProps {
  children: ReactNode;
  edges?: ("top" | "bottom")[];
  /** Draw gradient under the status bar; pad content with `useStatusBarInset()`. */
  edgeToEdge?: boolean;
}

export function Screen({ children, edges = ["top"], edgeToEdge = false, style, ...props }: ScreenProps) {
  const resolvedEdges = edgeToEdge ? edges.filter((edge) => edge !== "top") : edges;

  if (edgeToEdge && resolvedEdges.length === 0) {
    return (
      <View style={[styles.safe, style]} {...props}>
        <GradientBackground style={styles.inner}>{children}</GradientBackground>
      </View>
    );
  }

  return (
    <SafeAreaView style={[styles.safe, style]} edges={resolvedEdges} {...props}>
      <GradientBackground style={styles.inner}>{children}</GradientBackground>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "transparent" },
  inner: { flex: 1, minHeight: 0 },
});
