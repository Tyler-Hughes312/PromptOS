import { AuthForm } from "@/src/components/AuthForm";
import { AuthScreenLayout } from "@/src/components/AuthScreenLayout";
import { useTheme } from "@/src/theme/ThemeProvider";
import { Text } from "@/src/ui";
import { useRouter } from "expo-router";
import { Pressable, StyleSheet } from "react-native";

export default function LoginScreen() {
  const router = useRouter();
  const { colors } = useTheme();

  return (
    <AuthScreenLayout
      subtitle="Intelligent routing for your AI stack"
      footer={
        <Pressable style={styles.claudeLink} onPress={() => router.push("/(onboarding)/claude")}>
          <Text variant="body" style={{ color: colors.accent }}>
            Have Claude Pro? Connect in 2 minutes →
          </Text>
        </Pressable>
      }
    >
      <AuthForm mode="login" />
    </AuthScreenLayout>
  );
}

const styles = StyleSheet.create({
  claudeLink: {
    marginTop: 20,
    alignItems: "center",
    paddingBottom: 8,
  },
});
