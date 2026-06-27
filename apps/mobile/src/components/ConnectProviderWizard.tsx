import { ToolLogo } from "@/src/components/ToolLogo";
import { api } from "@/src/lib/api";
import { screenPaddingX } from "@/src/theme/layout";
import { useTheme } from "@/src/theme/ThemeProvider";
import { Button, Card, Text, TextField } from "@/src/ui";
import { getProviderSetup, type ToolId } from "@promptos/shared";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import * as Linking from "expo-linking";
import { useRef, useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";

export interface ConnectProviderWizardProps {
  toolId: ToolId;
  onBack: () => void;
  onSuccess: () => void;
  onPickDifferentProvider?: () => void;
  onSkip?: () => void;
  showSkip?: boolean;
}

export function ConnectProviderWizard({
  toolId,
  onBack,
  onSuccess,
  onPickDifferentProvider,
  onSkip,
  showSkip = false,
}: ConnectProviderWizardProps) {
  const { colors } = useTheme();
  const setup = getProviderSetup(toolId);
  const scrollRef = useRef<ScrollView>(null);

  const [step, setStep] = useState(0);
  const [quickMode, setQuickMode] = useState(false);
  const [apiKey, setApiKey] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!setup) {
    return (
      <View style={styles.centered}>
        <Text variant="body">This provider does not support API key setup.</Text>
        <Button label="Go back" variant="secondary" onPress={onBack} />
      </View>
    );
  }

  const showConsole = quickMode || step >= 1;
  const showForm = quickMode || step >= 2;

  const openConsole = () => {
    void Linking.openURL(setup.consoleUrl);
  };

  const enableQuickMode = () => {
    setQuickMode(true);
    setStep(2);
    scrollRef.current?.scrollToEnd({ animated: true });
  };

  const handleConnect = async () => {
    if (!apiKey.trim()) return;
    setLoading(true);
    setError(null);
    try {
      await api.connectTool(toolId, apiKey.trim());
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      onSuccess();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Connection failed");
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScrollView
      ref={scrollRef}
      contentContainerStyle={styles.scroll}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="always"
      keyboardDismissMode="none"
    >
      <Pressable style={styles.backRow} onPress={onBack}>
        <Ionicons name="chevron-back" size={22} color={colors.accent} />
        <Text variant="body" style={{ color: colors.accent }}>
          Back
        </Text>
      </Pressable>

      <Animated.View entering={FadeInDown.springify()} style={styles.hero}>
        <View style={[styles.logoWrap, { backgroundColor: colors.bgElevated, borderColor: colors.borderSubtle }]}>
          <ToolLogo toolId={toolId} size={52} variant="color" />
        </View>
        <Text variant="title" style={styles.headline}>
          {setup.headline}
        </Text>
        <Text variant="bodySecondary" style={styles.lead}>
          {setup.lead}
        </Text>
      </Animated.View>

      {!quickMode ? (
        <Pressable onPress={enableQuickMode} style={styles.quickLink}>
          <Text variant="body" style={{ color: colors.accent }}>
            Already have your API key?
          </Text>
        </Pressable>
      ) : null}

      {!quickMode ? (
        <View style={styles.steps}>
          {setup.steps.map((s, i) => (
            <Animated.View key={s.title} entering={FadeInDown.delay(80 + i * 60)}>
              <Pressable onPress={() => setStep(i)}>
                <Card
                  style={[
                    styles.stepCard,
                    step === i && { borderColor: colors.accent, backgroundColor: colors.accentSoft },
                  ]}
                >
                  <Text variant="caption" style={{ color: colors.accent }}>
                    Step {i + 1}
                  </Text>
                  <Text variant="headline">{s.title}</Text>
                  <Text variant="bodySecondary">{s.body}</Text>
                </Card>
              </Pressable>
            </Animated.View>
          ))}
        </View>
      ) : null}

      {showConsole ? (
        <Animated.View entering={FadeInDown}>
          <Button label={setup.consoleLabel} variant="secondary" onPress={openConsole} />
          <Text variant="captionMuted" style={styles.consoleHint}>
            {setup.consoleHint}
          </Text>
        </Animated.View>
      ) : null}

      {showForm ? (
        <Animated.View entering={FadeInDown} style={styles.form}>
          <TextField
            label={setup.keyLabel}
            value={apiKey}
            onChangeText={setApiKey}
            placeholder={setup.keyPlaceholder}
            secureTextEntry
            autoCapitalize="none"
            autoCorrect={false}
          />
          {error ? (
            <Text variant="body" style={{ color: colors.danger }}>
              {error}
            </Text>
          ) : null}
          <Button
            label={setup.connectLabel}
            loading={loading}
            disabled={!apiKey.trim()}
            onPress={() => void handleConnect()}
          />
        </Animated.View>
      ) : null}

      <View style={styles.footer}>
        {onPickDifferentProvider ? (
          <Pressable onPress={onPickDifferentProvider}>
            <Text variant="body" style={{ color: colors.accent }}>
              Connect a different provider instead
            </Text>
          </Pressable>
        ) : null}
        {showSkip && onSkip ? (
          <Pressable onPress={onSkip}>
            <Text variant="captionMuted">Skip for now</Text>
          </Pressable>
        ) : null}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: {
    padding: screenPaddingX,
    paddingBottom: 40,
  },
  centered: {
    flex: 1,
    padding: screenPaddingX,
    justifyContent: "center",
    gap: 16,
  },
  backRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginBottom: 12,
  },
  hero: {
    alignItems: "center",
    marginBottom: 16,
  },
  logoWrap: {
    width: 72,
    height: 72,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 14,
  },
  headline: {
    marginBottom: 8,
    textAlign: "center",
  },
  lead: {
    textAlign: "center",
    marginBottom: 8,
  },
  quickLink: {
    alignItems: "center",
    marginBottom: 16,
  },
  steps: {
    gap: 10,
    marginBottom: 20,
  },
  stepCard: {
    marginBottom: 0,
    gap: 6,
  },
  consoleHint: {
    textAlign: "center",
    marginTop: 8,
    marginBottom: 16,
  },
  form: {
    gap: 12,
    marginBottom: 24,
  },
  footer: {
    gap: 16,
    alignItems: "center",
    marginTop: 8,
  },
});
