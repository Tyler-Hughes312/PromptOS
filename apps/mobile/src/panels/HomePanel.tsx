import { ChatThread } from "@/src/components/ChatThread";
import { usePromptStore } from "@/src/stores";
import { useApiHealthStore } from "@/src/stores/apiHealthStore";
import { useShellStore } from "@/src/stores/shellStore";
import { screenPaddingX } from "@/src/theme/layout";
import { useTheme } from "@/src/theme/ThemeProvider";
import { Text } from "@/src/ui";
import { useEffect } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { launchAgentMission } from "@/src/lib/agentLaunch";

export function HomePanel() {
  const prompt = usePromptStore();
  const setActiveTab = useShellStore((s) => s.setActiveTab);
  const apiHealth = useApiHealthStore();
  const { colors } = useTheme();

  useEffect(() => {
    void apiHealth.check();
  }, []);

  return (
    <View style={styles.wrap}>
      {apiHealth.status === "offline" ? (
        <Pressable style={[styles.offlineBanner, { backgroundColor: colors.bgElevated, borderColor: colors.warning }]} onPress={() => void apiHealth.check()}>
          <Text variant="caption" style={{ color: colors.warning }}>
            API offline — tap to retry. Local Llama may still work if enabled.
          </Text>
        </Pressable>
      ) : null}
      {prompt.error ? (
        <View style={[styles.errorBanner, { backgroundColor: colors.dangerSoft, borderColor: colors.danger }]}>
          <Text variant="caption" style={{ color: colors.danger }}>
            {prompt.error}
          </Text>
        </View>
      ) : null}
      <ChatThread
        messages={prompt.messages}
        isStreaming={prompt.isStreaming}
        streamingMessageId={prompt.streamingMessageId}
        streamingStatus={prompt.streamingStatus}
        matchedSkills={prompt.matchedSkills}
        onViewUsage={() => setActiveTab("spend")}
        onSuggestionPress={(text) => prompt.setPrompt(text)}
        onLaunchAgent={(goal) => launchAgentMission({ setActiveTab }, goal)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flex: 1,
    minHeight: 0,
    paddingHorizontal: screenPaddingX,
  },
  offlineBanner: {
    borderWidth: 1,
    borderRadius: 8,
    padding: 10,
    marginBottom: 8,
  },
  errorBanner: {
    borderWidth: 1,
    borderRadius: 8,
    padding: 10,
    marginBottom: 8,
  },
});
