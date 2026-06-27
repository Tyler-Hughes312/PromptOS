import type { ChatMessage } from "@promptos/shared";
import { TOOL_REGISTRY } from "@promptos/shared";
import { Image, Pressable, StyleSheet, View } from "react-native";
import { useTheme } from "@/src/theme/ThemeProvider";
import { radius } from "@/src/theme/tokens";
import { Text } from "@/src/ui";
import { AssistantLoading } from "./AssistantLoading";
import { AgentMissionCard } from "./AgentMissionCard";
import { FormattedMessage } from "./FormattedMessage";
import { GeneratedImageCard } from "./GeneratedImageCard";
import { WorkspaceLinkCard } from "./WorkspaceLinkCard";

interface ChatBubbleProps {
  message: ChatMessage;
  isStreaming?: boolean;
  streamingStatus?: string | null;
  onViewUsage?: () => void;
  onLaunchAgent?: (goal?: string) => Promise<boolean>;
  matchedSkills?: Array<{ id: string; name: string; source: string }>;
}

function providerLabel(toolId: string): string {
  if (toolId === "openai") return "ChatGPT";
  return TOOL_REGISTRY[toolId as keyof typeof TOOL_REGISTRY]?.name ?? toolId;
}

export function ChatBubble({
  message,
  isStreaming,
  streamingStatus,
  onViewUsage,
  onLaunchAgent,
  matchedSkills,
}: ChatBubbleProps) {
  const { colors } = useTheme();
  const isUser = message.role === "user";
  const showLoading =
    isStreaming && !message.content.trim() && !message.imageUri && !message.error;

  if (isUser) {
    return (
      <View style={styles.rowUser}>
        <View style={[styles.userBubble, { backgroundColor: colors.userBubble }]}>
          {message.attachmentUris && message.attachmentUris.length > 0 ? (
            <View style={styles.userImages}>
              {message.attachmentUris.map((uri) => (
                <Image key={uri} source={{ uri }} style={styles.userImage} resizeMode="cover" />
              ))}
            </View>
          ) : null}
          {message.content ? (
            <Text variant="body" style={{ color: colors.userBubbleText, lineHeight: 22 }}>
              {message.content}
            </Text>
          ) : null}
        </View>
      </View>
    );
  }

  return (
    <View style={styles.rowAssistant}>
      <View style={styles.assistantBody}>
        {message.routing ? (
          <Text variant="captionMuted" style={styles.modelLine}>
            {providerLabel(message.routing.selectedTool)} · {message.routing.selectedModel}
          </Text>
        ) : null}

        {matchedSkills && matchedSkills.length > 0 ? (
          <Text variant="captionMuted" style={styles.modelLine}>
            {matchedSkills.length} skill{matchedSkills.length === 1 ? "" : "s"} applied
          </Text>
        ) : null}

        {showLoading ? (
          <AssistantLoading label={streamingStatus ?? "Thinking…"} />
        ) : null}

        {message.imageUri ? (
          <GeneratedImageCard imageUri={message.imageUri} />
        ) : null}

        {message.content ? (
          <View style={styles.prose}>
            <FormattedMessage
              content={message.content}
              isStreaming={isStreaming && !message.imageUri}
            />
          </View>
        ) : null}

        {message.workspaceLink ? <WorkspaceLinkCard link={message.workspaceLink} /> : null}

        {message.agentSuggest && onLaunchAgent ? (
          <AgentMissionCard suggest={message.agentSuggest} onLaunch={onLaunchAgent} />
        ) : null}

        {message.error ? (
          <View style={[styles.errorBox, { backgroundColor: colors.dangerSoft, borderColor: colors.danger }]}>
            <Text variant="body" style={{ color: colors.danger }}>
              {message.error}
            </Text>
          </View>
        ) : null}

        {message.costUSD != null && !isStreaming ? (
          onViewUsage ? (
            <Pressable onPress={onViewUsage} hitSlop={8}>
              <Text variant="captionMuted" style={styles.meta}>
                ${message.costUSD.toFixed(4)} · View usage
              </Text>
            </Pressable>
          ) : (
            <Text variant="captionMuted" style={styles.meta}>
              ${message.costUSD.toFixed(4)}
            </Text>
          )
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  rowUser: {
    alignItems: "flex-end",
    marginBottom: 20,
  },
  userBubble: {
    maxWidth: "82%",
    borderRadius: 22,
    borderBottomRightRadius: 6,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  rowAssistant: {
    marginBottom: 24,
    paddingRight: 8,
  },
  assistantBody: {
    gap: 10,
  },
  modelLine: {
    marginBottom: 2,
  },
  prose: {
    maxWidth: "100%",
  },
  userImages: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    marginBottom: 8,
  },
  userImage: {
    width: 72,
    height: 72,
    borderRadius: radius.md,
  },
  errorBox: {
    borderRadius: radius.md,
    borderWidth: 1,
    padding: 12,
  },
  meta: {
    marginTop: 2,
  },
});
