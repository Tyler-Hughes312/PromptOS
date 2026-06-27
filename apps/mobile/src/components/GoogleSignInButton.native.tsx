import { signInWithGoogle } from "@/src/lib/firebase";
import { colors, radius } from "@/src/theme/tokens";
import { typography } from "@/src/theme/typography";
import * as Google from "expo-auth-session/providers/google";
import { useEffect } from "react";
import { Pressable, StyleSheet, Text } from "react-native";

interface GoogleSignInButtonProps {
  label: string;
  disabled?: boolean;
  onBegin?: () => void;
  onSuccess: () => void;
  onError: (err: unknown) => void;
}

export function GoogleSignInButton({ label, disabled, onBegin, onSuccess, onError }: GoogleSignInButtonProps) {
  const webClientId = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;
  const [request, response, promptAsync] = Google.useIdTokenAuthRequest({
    clientId: webClientId ?? "missing-client-id",
    iosClientId: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID,
    androidClientId: process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID,
  });

  useEffect(() => {
    if (response?.type !== "success" || !response.params.id_token) return;
    signInWithGoogle(response.params.id_token).then(onSuccess).catch(onError);
  }, [response, onSuccess, onError]);

  const handlePress = async () => {
    if (!webClientId) {
      onError(
        new Error(
          "Set EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID (Firebase Console → Authentication → Google → Web client ID).",
        ),
      );
      return;
    }
    onBegin?.();
    await promptAsync();
  };

  return (
    <Pressable
      style={[styles.googleBtn, (disabled || !request) && styles.googleBtnDisabled]}
      onPress={handlePress}
      disabled={disabled || !request}
    >
      <Text style={styles.googleGlyph}>G</Text>
      <Text style={styles.googleText}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  googleBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    padding: 14,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: "rgba(66,133,244,0.45)",
    backgroundColor: "rgba(66,133,244,0.1)",
  },
  googleBtnDisabled: { opacity: 0.5 },
  googleGlyph: { fontSize: 18, fontWeight: "700", color: "#4285F4" },
  googleText: { fontFamily: typography.bodyBold.fontFamily, color: colors.text, fontSize: 15 },
});
