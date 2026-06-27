import { formatFirebaseAuthError } from "@/src/lib/auth/firebaseErrors";
import { isFirebaseConfigured } from "@/src/lib/firebase";
import { GoogleSignInButton } from "@/src/components/GoogleSignInButton";
import { useAuthStore } from "@/src/stores";
import { useIsCompactScreen } from "@/src/theme/layout";
import { useTheme } from "@/src/theme/ThemeProvider";
import { radius } from "@/src/theme/tokens";
import { Button, Card, Text, TextField } from "@/src/ui";
import { Link } from "expo-router";
import { useState } from "react";
import { Platform, Pressable, StyleSheet, View } from "react-native";

type AuthMode = "login" | "register";

interface AuthFormProps {
  mode: AuthMode;
}

export function AuthForm({ mode }: AuthFormProps) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { login, register, syncProfile, skipAuth, isDevMode } = useAuthStore();
  const { colors } = useTheme();
  const isRegister = mode === "register";
  const compact = useIsCompactScreen();

  const handleEmailSubmit = async () => {
    if (!email.trim() || !password) {
      setError("Enter your email and password.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      if (isRegister) await register(email.trim(), password);
      else await login(email.trim(), password);
    } catch (err) {
      setError(formatFirebaseAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSuccess = async () => {
    setLoading(true);
    try {
      await syncProfile();
    } catch (err) {
      setError(formatFirebaseAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleError = (err: unknown) => {
    setError(formatFirebaseAuthError(err));
    setLoading(false);
  };

  return (
    <Card style={[styles.formCard, compact && styles.formCardCompact]}>
      <Text variant="headline" style={styles.formTitle}>
        {isRegister ? "Create your account" : "Welcome back"}
      </Text>
      <Text variant="bodySecondary" style={styles.formSub}>
        {isRegister
          ? "Sign up with email or Google to save tools and chat history."
          : "Sign in to route prompts and connect your AI tools."}
      </Text>

      <GoogleSignInButton
        label={isRegister ? "Sign up with Google" : "Continue with Google"}
        disabled={loading || !isFirebaseConfigured}
        onBegin={() => {
          setLoading(true);
          setError(null);
        }}
        onSuccess={handleGoogleSuccess}
        onError={handleGoogleError}
      />

      <View style={styles.divider}>
        <View style={[styles.dividerLine, { backgroundColor: colors.borderSubtle }]} />
        <Text variant="captionMuted">or email</Text>
        <View style={[styles.dividerLine, { backgroundColor: colors.borderSubtle }]} />
      </View>

      <TextField
        label="Email"
        value={email}
        onChangeText={setEmail}
        placeholder="you@company.com"
        autoCapitalize="none"
        keyboardType="email-address"
        autoComplete="email"
        editable={!loading}
      />

      <TextField
        label="Password"
        value={password}
        onChangeText={setPassword}
        placeholder={isRegister ? "At least 6 characters" : "••••••••"}
        secureTextEntry
        autoComplete={isRegister ? "new-password" : "password"}
        editable={!loading}
        style={styles.passwordField}
        onSubmitEditing={() => void handleEmailSubmit()}
        returnKeyType="go"
      />

      {Platform.OS === "web" ? (
        <Text variant="captionMuted">Press Enter to {isRegister ? "create account" : "sign in"}</Text>
      ) : null}

      {error ? (
        <Text variant="body" style={{ color: colors.danger, marginBottom: 8 }}>
          {error}
        </Text>
      ) : null}

      <Button
        label={isRegister ? "Create account" : "Sign in"}
        loading={loading}
        onPress={() => void handleEmailSubmit()}
      />

      <View style={styles.switchRow}>
        <Text variant="bodySecondary">
          {isRegister ? "Already have an account?" : "Don't have an account?"}
        </Text>
        <Link href={isRegister ? "/(auth)/login" : "/(auth)/register"} asChild>
          <Pressable>
            <Text variant="headline" style={{ color: colors.accent, fontSize: 14 }}>
              {isRegister ? "Sign in" : "Sign up"}
            </Text>
          </Pressable>
        </Link>
      </View>

      {isDevMode && Platform.OS !== "web" ? (
        <Pressable
          style={[styles.devBtn, { borderColor: colors.borderSubtle, backgroundColor: colors.bgComposer }]}
          onPress={skipAuth}
          disabled={loading}
        >
          <Text variant="caption">Dev mode</Text>
          <Text variant="captionMuted">Continue without Firebase (Expo Go only)</Text>
        </Pressable>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  formCard: {
    gap: 14,
  },
  formCardCompact: {
    padding: 18,
    borderRadius: radius.lg,
  },
  formTitle: {
    marginBottom: 2,
  },
  formSub: {
    marginBottom: 6,
  },
  passwordField: {
    marginTop: 0,
  },
  divider: {
    flexDirection: "row",
    alignItems: "center",
    marginVertical: 4,
    gap: 12,
  },
  dividerLine: {
    flex: 1,
    height: 1,
  },
  switchRow: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 6,
    marginTop: 4,
  },
  devBtn: {
    marginTop: 8,
    padding: 14,
    borderRadius: radius.lg,
    borderWidth: 1,
    alignItems: "center",
    gap: 4,
  },
});
