import { usePromptStore } from "@/src/stores";
import { useConversationStore } from "@/src/stores/conversationStore";
import { useCallback } from "react";
import { Alert, Platform } from "react-native";

export function useChatHistory() {
  const conversations = useConversationStore((s) => s.conversations);
  const isLoading = useConversationStore((s) => s.isLoading);
  const activeId = useConversationStore((s) => s.activeConversationId);
  const fetch = useConversationStore((s) => s.fetch);
  const loadConversation = useConversationStore((s) => s.loadConversation);
  const startNew = useConversationStore((s) => s.startNew);
  const remove = useConversationStore((s) => s.remove);
  const rename = useConversationStore((s) => s.rename);
  const isStreaming = usePromptStore((s) => s.isStreaming);
  const startNewChat = usePromptStore((s) => s.startNewChat);
  const loadMessages = usePromptStore((s) => s.loadMessages);

  const resumeConversation = useCallback(
    async (id: string) => {
      if (isStreaming) return false;
      try {
        const messages = await loadConversation(id);
        loadMessages(messages, id);
        return true;
      } catch (err) {
        Alert.alert("Chat history", err instanceof Error ? err.message : "Failed to load chat");
        return false;
      }
    },
    [isStreaming, loadConversation, loadMessages],
  );

  const beginNewChat = useCallback(async () => {
    if (isStreaming) return;
    await startNew();
    startNewChat();
  }, [isStreaming, startNew, startNewChat]);

  const deleteConversation = useCallback(
    (id: string, title: string) => {
      Alert.alert("Delete chat", `Remove "${title}"?`, [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: () => {
            void (async () => {
              await remove(id);
              if (activeId === id) startNewChat();
            })();
          },
        },
      ]);
    },
    [activeId, remove, startNewChat],
  );

  const renameConversation = useCallback(
    (id: string, currentTitle: string) => {
      const save = (value: string | null | undefined) => {
        const trimmed = value?.trim();
        if (trimmed) void rename(id, trimmed);
      };

      if (Platform.OS === "web") {
        const next = window.prompt("Rename chat", currentTitle);
        save(next);
        return;
      }

      Alert.alert("Rename chat", currentTitle, [
        { text: "Cancel", style: "cancel" },
        {
          text: "Rename",
          onPress: () => {
            if (Platform.OS === "ios") {
              Alert.prompt("New title", undefined, [
                { text: "Cancel", style: "cancel" },
                { text: "Save", onPress: save },
              ], "plain-text", currentTitle);
            }
          },
        },
      ]);
    },
    [rename],
  );

  const manageConversation = useCallback(
    (id: string, title: string) => {
      Alert.alert(title, undefined, [
        { text: "Rename", onPress: () => renameConversation(id, title) },
        { text: "Delete", style: "destructive", onPress: () => deleteConversation(id, title) },
        { text: "Cancel", style: "cancel" },
      ]);
    },
    [deleteConversation, renameConversation],
  );

  return {
    conversations,
    isLoading,
    activeId,
    fetch,
    resumeConversation,
    beginNewChat,
    deleteConversation,
    renameConversation,
    manageConversation,
    isStreaming,
  };
}
