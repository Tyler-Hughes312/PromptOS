import type { ChatMessage } from "@promptos/shared";
import { useEffect, useRef } from "react";
import { Keyboard, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useKeyboardVisible } from "@/src/hooks/useKeyboardVisible";
import { useHomeComposerInset } from "../theme/layout";
import { useTheme } from "@/src/theme/ThemeProvider";
import { radius } from "@/src/theme/tokens";
import { Text } from "@/src/ui";
import { ChatBubble } from "./ChatBubble";

const SUGGESTIONS = [
  "Summarize my notes into a doc",
  "Help me draft an email",
  "Research a topic and outline key points",
] as const;

interface ChatThreadProps {
  messages: ChatMessage[];
  isStreaming: boolean;
  streamingMessageId: string | null;
  streamingStatus?: string | null;
  matchedSkills?: Array<{ id: string; name: string; source: string }>;
  onViewUsage?: () => void;
  onSuggestionPress?: (text: string) => void;
  onLaunchAgent?: (goal?: string) => Promise<boolean>;
}

export function ChatThread({
  messages,
  isStreaming,
  streamingMessageId,
  streamingStatus = null,
  onViewUsage,
  onSuggestionPress,
  onLaunchAgent,
  matchedSkills = [],
}: ChatThreadProps) {
  const scrollRef = useRef<ScrollView>(null);
  const bottomInset = useHomeComposerInset();
  const keyboardVisible = useKeyboardVisible();
  const { colors } = useTheme();

  useEffect(() => {
    scrollRef.current?.scrollToEnd({ animated: true });
  }, [messages, isStreaming]);

  if (messages.length === 0) {
    return (
      <ScrollView
        style={styles.thread}
        contentContainerStyle={[
          styles.emptyState,
          { paddingBottom: bottomInset },
          keyboardVisible && styles.emptyStateKeyboard,
        ]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        onScrollBeginDrag={Keyboard.dismiss}
      >
        <Pressable
          style={[styles.emptyPressable, keyboardVisible && styles.emptyPressableKeyboard]}
          onPress={Keyboard.dismiss}
          accessible={false}
        >
          <View style={[styles.glow, { backgroundColor: colors.glowAccent }]} />
          <Text variant="title" style={styles.greeting}>
            What can I help with?
          </Text>
          <Text variant="bodySecondary" style={styles.sub}>
            Ask anything — PromptOS routes to the best AI you have connected.
          </Text>
          <View style={styles.suggestions}>
            {SUGGESTIONS.map((text) => (
              <Pressable
                key={text}
                style={({ pressed }) => [
                  styles.chip,
                  {
                    backgroundColor: pressed ? colors.accentSoft : colors.bgElevated,
                    borderColor: pressed ? colors.accentMuted : colors.borderSubtle,
                  },
                ]}
                onPress={() => onSuggestionPress?.(text)}
              >
                <Text variant="body">{text}</Text>
              </Pressable>
            ))}
          </View>
        </Pressable>
      </ScrollView>
    );
  }

  return (
    <ScrollView
      ref={scrollRef}
      style={styles.thread}
      contentContainerStyle={[styles.threadContent, { paddingBottom: bottomInset }]}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="interactive"
      onScrollBeginDrag={Keyboard.dismiss}
    >
      {messages.map((msg) => (
        <ChatBubble
          key={msg.id}
          message={msg}
          isStreaming={isStreaming && msg.id === streamingMessageId}
          streamingStatus={msg.id === streamingMessageId ? streamingStatus : null}
          onViewUsage={onViewUsage}
          onLaunchAgent={onLaunchAgent}
          matchedSkills={
            msg.role === "assistant" &&
            matchedSkills.length > 0 &&
            (msg.id === streamingMessageId || msg.routing)
              ? matchedSkills
              : undefined
          }
        />
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  thread: {
    flex: 1,
  },
  threadContent: {
    paddingVertical: 12,
  },
  emptyState: {
    flexGrow: 1,
    justifyContent: "center",
    paddingHorizontal: 8,
    paddingTop: 24,
  },
  emptyStateKeyboard: {
    justifyContent: "flex-start",
    paddingTop: 12,
  },
  emptyPressable: {
    flexGrow: 1,
    justifyContent: "center",
  },
  emptyPressableKeyboard: {
    justifyContent: "flex-start",
  },
  glow: {
    position: "absolute",
    width: 220,
    height: 220,
    borderRadius: 110,
    top: "18%",
    left: -40,
    opacity: 0.7,
  },
  greeting: {
    marginBottom: 8,
  },
  sub: {
    marginBottom: 28,
    maxWidth: 320,
  },
  suggestions: {
    gap: 10,
  },
  chip: {
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: radius.lg,
    borderWidth: 1,
  },
});
