import { useChatHistory } from "@/src/hooks/useChatHistory";
import { formatRelativeTime } from "@/src/lib/formatRelativeTime";
import { useTheme } from "@/src/theme/ThemeProvider";
import { screenPaddingX } from "@/src/theme/layout";
import { radius } from "@/src/theme/tokens";
import { Text } from "@/src/ui";
import { Ionicons } from "@expo/vector-icons";
import BottomSheet, { BottomSheetBackdrop, BottomSheetFlatList } from "@gorhom/bottom-sheet";
import type { ConversationSummary } from "@promptos/shared";
import { forwardRef, useCallback, useEffect, useMemo } from "react";
import { ActivityIndicator, Pressable, StyleSheet, View } from "react-native";

interface ChatHistorySheetProps {
  onClose: () => void;
}

export const ChatHistorySheet = forwardRef<BottomSheet, ChatHistorySheetProps>(
  function ChatHistorySheet({ onClose }, ref) {
    const { colors } = useTheme();
    const {
      conversations,
      isLoading,
      activeId,
      fetch,
      resumeConversation,
      beginNewChat,
      deleteConversation,
      manageConversation,
      isStreaming,
    } = useChatHistory();

    const snapPoints = useMemo(() => ["65%", "90%"], []);

    useEffect(() => {
      void fetch();
    }, [fetch]);

    const renderBackdrop = useCallback(
      (props: React.ComponentProps<typeof BottomSheetBackdrop>) => (
        <BottomSheetBackdrop {...props} disappearsOnIndex={-1} appearsOnIndex={0} />
      ),
      [],
    );

    const handleSelect = async (item: ConversationSummary) => {
      const ok = await resumeConversation(item.id);
      if (ok) onClose();
    };

    const handleNewChat = async () => {
      await beginNewChat();
      onClose();
    };

    return (
      <BottomSheet
        ref={ref}
        index={-1}
        snapPoints={snapPoints}
        enablePanDownToClose
        onClose={onClose}
        backdropComponent={renderBackdrop}
        backgroundStyle={{ backgroundColor: colors.bgElevated }}
        handleIndicatorStyle={{ backgroundColor: colors.textMuted }}
      >
        <View style={[styles.header, { borderBottomColor: colors.borderSubtle }]}>
          <Text variant="headline">Chat history</Text>
          <Pressable
            onPress={() => void handleNewChat()}
            disabled={isStreaming}
            style={[styles.newBtn, { backgroundColor: colors.accentSoft, borderColor: colors.accent }]}
          >
            <Ionicons name="add" size={18} color={colors.accent} />
            <Text variant="caption" style={{ color: colors.accent }}>
              New chat
            </Text>
          </Pressable>
        </View>

        {isLoading && conversations.length === 0 ? (
          <View style={styles.center}>
            <ActivityIndicator color={colors.accent} />
          </View>
        ) : (
          <BottomSheetFlatList
            data={conversations}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.list}
            ListEmptyComponent={
              <View style={styles.center}>
                <Ionicons name="chatbubbles-outline" size={32} color={colors.textMuted} />
                <Text variant="bodySecondary" style={{ marginTop: 8, textAlign: "center" }}>
                  No conversations yet. Send a message to start your first chat.
                </Text>
              </View>
            }
            renderItem={({ item }) => {
              const active = item.id === activeId;
              return (
                <Pressable
                  onPress={() => void handleSelect(item)}
                  onLongPress={() => manageConversation(item.id, item.title)}
                  style={({ pressed }) => [
                    styles.row,
                    {
                      backgroundColor: active ? colors.accentSoft : pressed ? colors.bgComposer : colors.bgElevated,
                      borderColor: active ? colors.accent : colors.borderSubtle,
                    },
                  ]}
                >
                  <View style={styles.rowText}>
                    <Text variant="body" numberOfLines={1}>
                      {item.title}
                    </Text>
                    <Text variant="captionMuted" numberOfLines={1}>
                      {item.preview || `${item.messageCount} messages`}
                    </Text>
                  </View>
                  <Text variant="captionMuted">{formatRelativeTime(item.updatedAt)}</Text>
                </Pressable>
              );
            }}
          />
        )}
      </BottomSheet>
    );
  },
);

const styles = StyleSheet.create({
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: screenPaddingX,
    paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  newBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  list: {
    paddingHorizontal: screenPaddingX,
    paddingTop: 12,
    paddingBottom: 32,
    gap: 8,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 14,
    borderRadius: radius.lg,
    borderWidth: 1,
    marginBottom: 8,
    gap: 12,
  },
  rowText: {
    flex: 1,
    gap: 2,
  },
  center: {
    padding: 32,
    alignItems: "center",
    justifyContent: "center",
  },
});
