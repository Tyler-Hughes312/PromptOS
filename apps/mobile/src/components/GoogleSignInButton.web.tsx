import { signInWithGoogleAccount } from "@/src/lib/auth/googleSignIn.web";
import { colors, radius } from "@/src/theme/tokens";
import { typography } from "@/src/theme/typography";
import { Pressable, StyleSheet, Text } from "react-native";

interface GoogleSignInButtonProps {
  label: string;
  disabled?: boolean;
  onBegin?: () => void;
  onSuccess: () => void;
  onError: (err: unknown) => void;
}

export function GoogleSignInButton({ label, disabled, onBegin, onSuccess, onError }: GoogleSignInButtonProps) {
  const handlePress = async () => {
    onBegin?.();
    try {
      await signInWithGoogleAccount();
      onSuccess();
    } catch (err) {
      onError(err);
    }
  };

  return (
    <Pressable
      style={[styles.googleBtn, disabled && styles.googleBtnDisabled]}
      onPress={handlePress}
      disabled={disabled}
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
