import { useIsCompactScreen, screenPaddingX } from "@/src/theme/layout";
import { BrandMark, Screen, Text } from "@/src/ui";
import type { ReactNode } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from "react-native";

interface AuthScreenLayoutProps {
  subtitle: string;
  children: ReactNode;
  footer?: ReactNode;
}

export function AuthScreenLayout({ subtitle, children, footer }: AuthScreenLayoutProps) {
  const compact = useIsCompactScreen();

  return (
    <Screen edges={["top", "bottom"]}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        keyboardVerticalOffset={Platform.OS === "ios" ? 4 : 0}
      >
        <ScrollView
          contentContainerStyle={[styles.scroll, compact && styles.scrollCompact]}
          keyboardShouldPersistTaps="always"
          keyboardDismissMode="none"
          showsVerticalScrollIndicator={false}
        >
          <View style={[styles.header, compact && styles.headerCompact]}>
            <BrandMark size="lg" />
            <Text variant="bodySecondary" style={styles.subtitle}>
              {subtitle}
            </Text>
          </View>

          {children}
          {footer}
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  scroll: {
    flexGrow: 1,
    padding: 24,
    justifyContent: "center",
  },
  scrollCompact: {
    padding: screenPaddingX,
    justifyContent: "flex-start",
    paddingTop: 16,
  },
  header: {
    marginBottom: 28,
    alignItems: "center",
    gap: 12,
  },
  headerCompact: {
    marginBottom: 20,
  },
  subtitle: {
    textAlign: "center",
    maxWidth: 300,
  },
});
