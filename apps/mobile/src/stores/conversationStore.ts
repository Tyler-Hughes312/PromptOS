import type { ChatMessage, ConversationSummary, StoredChatMessage } from "@promptos/shared";
import { create } from "zustand";

function storedToChatMessage(msg: StoredChatMessage): ChatMessage {
  const imageUri =
    msg.imageData && msg.imageMimeType
      ? `data:${msg.imageMimeType};base64,${msg.imageData}`
      : undefined;

  return {
    id: msg.id,
    role: msg.role,
    content: msg.content,
    timestamp: msg.timestamp,
    imageUri,
    costUSD: msg.costUSD,
    error: msg.error,
    workspaceLink: msg.workspaceLink,
    routing: msg.routing
      ? {
          selectedTool: msg.routing.selectedTool,
          selectedModel: msg.routing.selectedModel,
          thinkingLevel: msg.routing.thinkingLevel,
          reasoning: "",
          estimatedCost: 0,
          alternatives: [],
          tokenBudget: 0,
        }
      : null,
  };
}

interface ConversationState {
  conversations: ConversationSummary[];
  activeConversationId: string | null;
  isLoading: boolean;
  error: string | null;
  fetch: () => Promise<void>;
  setActiveConversationId: (id: string | null) => void;
  loadConversation: (id: string) => Promise<ChatMessage[]>;
  startNew: () => Promise<string>;
  rename: (id: string, title: string) => Promise<void>;
  remove: (id: string) => Promise<void>;
  refreshAfterTurn: () => Promise<void>;
}

export const useConversationStore = create<ConversationState>((set, get) => ({
  conversations: [],
  activeConversationId: null,
  isLoading: false,
  error: null,

  fetch: async () => {
    set({ isLoading: true, error: null });
    try {
      const { api } = await import("../lib/api");
      const { conversations } = await api.listConversations();
      set({ conversations, isLoading: false });
    } catch (err) {
      set({
        error: err instanceof Error ? err.message : "Failed to load chats",
        isLoading: false,
      });
    }
  },

  setActiveConversationId: (id) => set({ activeConversationId: id }),

  loadConversation: async (id) => {
    const { api } = await import("../lib/api");
    const { messages } = await api.getConversation(id);
    set({ activeConversationId: id });
    return messages.map(storedToChatMessage);
  },

  startNew: async () => {
    const { api } = await import("../lib/api");
    const { conversation } = await api.createConversation();
    set((s) => ({
      activeConversationId: conversation.id,
      conversations: [conversation, ...s.conversations.filter((c) => c.id !== conversation.id)],
    }));
    return conversation.id;
  },

  rename: async (id, title) => {
    const trimmed = title.trim();
    if (!trimmed) return;
    const { api } = await import("../lib/api");
    const { conversation } = await api.updateConversation(id, { title: trimmed });
    set((s) => ({
      conversations: s.conversations.map((c) => (c.id === id ? conversation : c)),
    }));
  },

  remove: async (id) => {
    const { api } = await import("../lib/api");
    await api.deleteConversation(id);
    set((s) => ({
      conversations: s.conversations.filter((c) => c.id !== id),
      activeConversationId: s.activeConversationId === id ? null : s.activeConversationId,
    }));
  },

  refreshAfterTurn: async () => {
    try {
      const { api } = await import("../lib/api");
      const { conversations } = await api.listConversations();
      set({ conversations });
    } catch {
      // non-blocking
    }
  },
}));

export { storedToChatMessage };
