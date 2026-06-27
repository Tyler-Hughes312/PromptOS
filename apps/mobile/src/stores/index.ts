import { create } from "zustand";
import type { User } from "firebase/auth";
import type { ConnectedTool, RoutingDecision, ClassificationResult, UserProfile, ChatMessage, ThinkingLevel, PromptAttachment } from "@promptos/shared";
import type { ComposerAttachment } from "../ui/Composer";
import { subscribeToAuth, signIn, signUp, logOut, isFirebaseConfigured } from "../lib/firebase";

interface AuthState {
  user: User | null;
  profile: UserProfile | null;
  isLoading: boolean;
  isDevMode: boolean;
  onboardingSkipped: boolean;
  initialize: () => () => void;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  skipAuth: () => void;
  skipOnboarding: () => void;
  completeOnboarding: () => Promise<void>;
  syncProfile: () => Promise<void>;
  updateProfile: (patch: Partial<Pick<UserProfile, "displayName" | "onboardingComplete" | "defaultThinkingLevel" | "systemInstructions" | "routerPreference" | "routerEnabled">>) => Promise<void>;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  profile: null,
  isLoading: true,
  isDevMode: !isFirebaseConfigured,
  onboardingSkipped: false,

  initialize: () => {
    if (!isFirebaseConfigured) {
      set({ user: { uid: "dev-user" } as User, isLoading: false, isDevMode: true });
      return () => {};
    }
    const unsub = subscribeToAuth(async (user) => {
      if (user) {
        set({ user, isLoading: false, isDevMode: false });
        get().syncProfile().catch(() => {});
      } else {
        set({ user: null, profile: null, isLoading: false });
      }
    });
    return unsub;
  },

  syncProfile: async () => {
    if (!isFirebaseConfigured) return;
    const { api } = await import("../lib/api");
    const { profile } = await api.syncProfile();
    set({
      profile,
      onboardingSkipped: profile?.onboardingComplete === true,
    });
  },

  updateProfile: async (patch) => {
    const { api } = await import("../lib/api");
    const { profile } = await api.updateProfile(patch);
    set({
      profile,
      ...(patch.onboardingComplete === true ? { onboardingSkipped: true } : {}),
    });
  },

  login: async (email, password) => {
    await signIn(email, password);
    await get().syncProfile();
  },

  register: async (email, password) => {
    await signUp(email, password);
    await get().syncProfile();
  },

  logout: async () => {
    await logOut();
    set({ user: null, profile: null, onboardingSkipped: false });
  },

  skipAuth: () => {
    set({ user: { uid: "dev-user", email: "dev@promptos.local" } as User, isDevMode: true, isLoading: false });
  },

  skipOnboarding: () => {
    set({ onboardingSkipped: true });
    void get().completeOnboarding();
  },

  completeOnboarding: async () => {
    set({ onboardingSkipped: true });
    if (!isFirebaseConfigured) return;
    try {
      await get().updateProfile({ onboardingComplete: true });
    } catch {
      // Local skip still applies for this session
    }
  },
}));

interface SubscriptionState {
  tools: ConnectedTool[];
  isLoading: boolean;
  error: string | null;
  fetch: () => Promise<void>;
  setTools: (tools: ConnectedTool[]) => void;
  updateModels: (toolId: import("@promptos/shared").ToolId, enabledModels: string[]) => Promise<void>;
}

export const useSubscriptionStore = create<SubscriptionState>((set) => ({
  tools: [],
  isLoading: false,
  error: null,

  fetch: async () => {
    set({ isLoading: true, error: null });
    try {
      const { api } = await import("../lib/api");
      const data = await api.getSubscriptions();
      set({ tools: data.tools, isLoading: false });

      const hasCloudTools = data.tools.some(
        (t) => t.isActive && t.toolId !== "local_llama",
      );
      if (hasCloudTools) {
        void api.refreshAllSubscriptionModels().then((refreshed) => {
          if (refreshed.tools.length === 0) return;
          set((s) => ({
            tools: s.tools.map((t) => {
              const updated = refreshed.tools.find((r) => r.toolId === t.toolId);
              return updated
                ? {
                    ...t,
                    modelsAvailable: updated.modelsAvailable,
                    enabledModels: updated.enabledModels,
                  }
                : t;
            }),
          }));
        }).catch(() => {
          // GET /subscriptions also auto-syncs stale catalogs on the server
        });
      }
    } catch (err) {
      set({ error: err instanceof Error ? err.message : "Failed to load", isLoading: false });
    }
  },

  updateModels: async (toolId, enabledModels) => {
    const { api } = await import("../lib/api");
    const result = await api.updateSubscriptionModels(toolId, enabledModels);
    set((s) => ({
      tools: s.tools.map((t) =>
        t.toolId === toolId
          ? {
              ...t,
              enabledModels: result.enabledModels,
              modelsAvailable: result.modelsAvailable ?? t.modelsAvailable,
            }
          : t,
      ),
    }));
  },

  setTools: (tools) => set({ tools }),
}));

function newMessageId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

interface GoogleState {
  connected: boolean;
  email?: string;
  isDevMode: boolean;
  oauthConfigured: boolean;
  isLoading: boolean;
  isConnecting: boolean;
  error: string | null;
  fetchStatus: () => Promise<void>;
  connect: () => Promise<void>;
  disconnect: () => Promise<void>;
}

export const useGoogleStore = create<GoogleState>((set) => ({
  connected: false,
  isDevMode: false,
  oauthConfigured: false,
  isLoading: false,
  isConnecting: false,
  error: null,

  fetchStatus: async () => {
    set({ isLoading: true, error: null });
    try {
      const { api } = await import("../lib/api");
      const { tryCompleteGoogleOAuthFromUrl } = await import("../lib/googleAuth");
      const completed = await tryCompleteGoogleOAuthFromUrl((code, redirectUri) =>
        api.connectGoogle(code, redirectUri),
      );
      if (completed) {
        set({
          connected: true,
          email: completed.email,
          isDevMode: false,
          oauthConfigured: true,
          isLoading: false,
        });
        return;
      }

      const status = await api.getGoogleStatus();
      const isDevMode = status.isDevMode === true;

      if (isDevMode) {
        await api.disconnectGoogle();
        set({
          connected: false,
          email: undefined,
          isDevMode: false,
          oauthConfigured: status.oauthConfigured ?? false,
          isLoading: false,
        });
        return;
      }

      set({
        connected: status.connected,
        email: status.email,
        isDevMode: false,
        oauthConfigured: status.oauthConfigured ?? !isDevMode,
        isLoading: false,
      });
    } catch (err) {
      set({ error: err instanceof Error ? err.message : "Failed to load", isLoading: false });
    }
  },

  connect: async () => {
    set({ isConnecting: true, error: null });
    try {
      const { connectGoogleWorkspace } = await import("../lib/googleAuth");
      const { api } = await import("../lib/api");
      const { isFirebaseConfigured } = await import("../lib/firebase");
      const { email } = await connectGoogleWorkspace(
        (redirectUri) => api.getGoogleAuthUrl(redirectUri),
        (code, redirectUri) => api.connectGoogle(code, redirectUri),
        !isFirebaseConfigured ? () => api.connectGoogleDev() : undefined,
      );
      set({
        connected: true,
        email,
        isDevMode: false,
        oauthConfigured: true,
        isConnecting: false,
      });
    } catch (err) {
      set({ error: err instanceof Error ? err.message : "Connection failed", isConnecting: false });
      throw err;
    }
  },

  disconnect: async () => {
    const { api } = await import("../lib/api");
    await api.disconnectGoogle();
    set({ connected: false, email: undefined, isDevMode: false });
  },
}));

interface SpendState {
  data: {
    thisMonth: { totalUSD: number; byTool: Record<string, number>; promptCount?: number };
    history: Array<{ date: string; costUSD: number }>;
    wastedSpend: string[];
  } | null;
  error: string | null;
  fetch: () => Promise<void>;
}

export const useSpendStore = create<SpendState>((set) => ({
  data: null,
  error: null,
  fetch: async () => {
    try {
      const { api } = await import("../lib/api");
      const data = await api.getSpendAnalytics();
      set({ data, error: null });
    } catch (err) {
      set({
        error: err instanceof Error ? err.message : "Failed to load usage",
      });
    }
  },
}));

interface PromptState {
  prompt: string;
  messages: ChatMessage[];
  streamingMessageId: string | null;
  isStreaming: boolean;
  streamingStatus: string | null;
  routing: RoutingDecision | null;
  classification: ClassificationResult | null;
  matchedSkills: Array<{ id: string; name: string; source: string }>;
  lastCreatedSkill: import("@promptos/shared").Skill | null;
  costUSD: number | null;
  error: string | null;
  thinkingLevel: ThinkingLevel | null;
  pendingAttachments: ComposerAttachment[];
  setPrompt: (prompt: string) => void;
  setThinkingLevel: (level: ThinkingLevel) => void;
  addAttachment: (attachment: ComposerAttachment) => void;
  removeAttachment: (index: number) => void;
  clearAttachments: () => void;
  submit: () => Promise<void>;
  clearChat: () => void;
  startNewChat: () => void;
  loadMessages: (messages: ChatMessage[], conversationId: string) => void;
  createDocument: () => Promise<void>;
  createSlides: () => Promise<void>;
  postAgentResult: (summary: string) => void;
  reset: () => void;
}

export const usePromptStore = create<PromptState>((set, get) => ({
  prompt: "",
  messages: [],
  streamingMessageId: null,
  isStreaming: false,
  streamingStatus: null,
  routing: null,
  classification: null,
  matchedSkills: [],
  lastCreatedSkill: null,
  costUSD: null,
  error: null,
  thinkingLevel: null,
  pendingAttachments: [],

  setPrompt: (prompt) => set({ prompt }),

  setThinkingLevel: (level) => set({ thinkingLevel: level }),

  addAttachment: (attachment) =>
    set((s) => {
      if (s.pendingAttachments.length >= 4) return s;
      return { pendingAttachments: [...s.pendingAttachments, attachment] };
    }),

  removeAttachment: (index) =>
    set((s) => ({
      pendingAttachments: s.pendingAttachments.filter((_, i) => i !== index),
    })),

  clearAttachments: () => set({ pendingAttachments: [] }),

  submit: async () => {
    const { prompt, messages, pendingAttachments, thinkingLevel } = get();
    const profileDefault = useAuthStore.getState().profile?.defaultThinkingLevel ?? "balanced";
    const effectiveThinking = thinkingLevel ?? profileDefault;
    const conversationState = (await import("./conversationStore")).useConversationStore.getState();
    let conversationId = conversationState.activeConversationId;

    if ((!prompt.trim() && pendingAttachments.length === 0) || get().isStreaming) return;

    const userText = prompt.trim() || "What's in this image?";
    const attachmentUris = pendingAttachments.map((a) => a.uri);

    let apiAttachments: PromptAttachment[] | undefined;
    if (pendingAttachments.length > 0) {
      apiAttachments = pendingAttachments.map((att) => {
        const data = att.uri.startsWith("data:")
          ? att.uri.split(",")[1] ?? ""
          : "";
        return { mimeType: att.mimeType, data };
      });
      if (apiAttachments.some((a) => !a.data)) {
        set({ error: "Could not read image attachment" });
        return;
      }
    }

    const { buildConversationHistory, resolveFollowUpAttachments } = await import("../lib/chatHistory");
    apiAttachments = resolveFollowUpAttachments(userText, messages, apiAttachments);

    const userMessage: ChatMessage = {
      id: newMessageId(),
      role: "user",
      content: userText,
      timestamp: new Date().toISOString(),
      attachmentUris: attachmentUris.length > 0 ? attachmentUris : undefined,
    };
    const assistantId = newMessageId();
    const assistantMessage: ChatMessage = {
      id: assistantId,
      role: "assistant",
      content: "",
      timestamp: new Date().toISOString(),
    };

    set({
      prompt: "",
      pendingAttachments: [],
      thinkingLevel: profileDefault,
      messages: [...messages, userMessage, assistantMessage],
      streamingMessageId: assistantId,
      isStreaming: true,
      streamingStatus: "Routing your request…",
      routing: null,
      error: null,
      costUSD: null,
      matchedSkills: [],
      lastCreatedSkill: null,
    });

    const history = buildConversationHistory([...messages, userMessage]);

    const { api } = await import("../lib/api");
    let capturedRouting: RoutingDecision | null = null;
    let capturedConversationId = conversationId;
    let capturedAgentSuggest: import("@promptos/shared").AgentSuggestPayload | null = null;

    const persistLocalTurn = async (assistantContent: string, costUSD = 0, error?: string) => {
      if (!capturedConversationId) return;
      const routingSummary = capturedRouting
        ? {
            selectedTool: capturedRouting.selectedTool,
            selectedModel: capturedRouting.selectedModel,
            thinkingLevel: capturedRouting.thinkingLevel,
          }
        : null;
      try {
        await api.appendConversationMessages(capturedConversationId, [
          {
            id: userMessage.id,
            role: "user",
            content: userMessage.content,
            timestamp: userMessage.timestamp,
            hasImage: attachmentUris.length > 0,
          },
          {
            id: assistantId,
            role: "assistant",
            content: assistantContent,
            timestamp: new Date().toISOString(),
            costUSD,
            error: error ?? null,
            routing: routingSummary,
          },
        ]);
        void conversationState.refreshAfterTurn();
      } catch {
        // non-blocking
      }
    };

    const routeOptions = {
      thinkingLevel: effectiveThinking,
      attachments: apiAttachments,
      conversationHistory: history,
      conversationId,
    };

    const streamCallbacks = {
      onRouting: ({ classification, routing, conversationId: routedId }: {
        classification: ClassificationResult;
        routing: RoutingDecision;
        conversationId?: string;
      }) => {
        capturedRouting = routing;
        const toolLabel = routing.selectedTool === "openai" ? "ChatGPT" : routing.selectedTool;
        const streamingStatus = classification.wantsImageGeneration
          ? `Creating image with ${toolLabel}…`
          : `Thinking with ${routing.selectedModel}…`;
        if (routedId) {
          capturedConversationId = routedId;
          conversationState.setActiveConversationId(routedId);
        }
        set({ classification, routing, streamingStatus });
        set((s) => ({
          messages: s.messages.map((m) =>
            m.id === assistantId ? { ...m, routing } : m,
          ),
        }));
      },
      onSkills: ({ matched }: { matched: Array<{ id: string; name: string; source: string }> }) =>
        set({ matchedSkills: matched }),
      onSkillCreated: (skill: import("@promptos/shared").Skill) => {
        set({ lastCreatedSkill: skill });
        void useSkillsStore.getState().fetch();
        set((s) => ({
          messages: s.messages.map((m) =>
            m.id === assistantId
              ? {
                  ...m,
                  content: m.content.includes(skill.name)
                    ? m.content
                    : `${m.content}\n\n✓ Skill **${skill.name}** saved — find it in Tools → Skills.`,
                }
              : m,
          ),
        }));
      },
      onWorkspaceLink: (link: import("@promptos/shared").WorkspaceLink) => {
        set((s) => ({
          messages: s.messages.map((m) =>
            m.id === assistantId ? { ...m, workspaceLink: link } : m,
          ),
        }));
      },
      onAgentSuggest: (payload: import("@promptos/shared").AgentSuggestPayload) => {
        capturedAgentSuggest = payload;
        set({ streamingStatus: "Browser task detected…" });
        set((s) => ({
          messages: s.messages.map((m) =>
            m.id === assistantId ? { ...m, agentSuggest: payload } : m,
          ),
        }));
      },
      onLocalExecute: (payload: import("@promptos/shared").LocalExecutePayload) => {
        if (payload.conversationId) {
          capturedConversationId = payload.conversationId;
          conversationState.setActiveConversationId(payload.conversationId);
        }
        void (async () => {
          const { streamLocalCompletion } = await import("../lib/localLlama");
          await streamLocalCompletion(payload, {
            onToken: (token) => {
              set((s) => ({
                messages: s.messages.map((m) =>
                  m.id === assistantId ? { ...m, content: m.content + token } : m,
                ),
              }));
            },
            onDone: () => {
              const content = get().messages.find((m) => m.id === assistantId)?.content ?? "";
              set((s) => ({
                isStreaming: false,
                streamingMessageId: null,
                costUSD: 0,
                messages: s.messages.map((m) =>
                  m.id === assistantId ? { ...m, costUSD: 0 } : m,
                ),
              }));
              void persistLocalTurn(content, 0);
              void useSpendStore.getState().fetch();
            },
            onError: (err) => {
              set((s) => ({
                isStreaming: false,
                streamingMessageId: null,
                error: err.message,
                messages: s.messages.map((m) =>
                  m.id === assistantId
                    ? { ...m, error: err.message, content: m.content || err.message }
                    : m,
                ),
              }));
              void persistLocalTurn(err.message, 0, err.message);
            },
          });
        })();
      },
      onLocalRoute: async (payload: import("@promptos/shared").LocalRoutePayload) => {
        set({ streamingStatus: "Routing on device…" });
        const { runLocalRouting } = await import("../lib/localLlama/engine");
        const decision = await runLocalRouting(payload);
        if (!decision) {
          streamCallbacks.onError("Could not parse on-device routing decision");
          return;
        }
        await runRoute(decision);
      },
      onToken: (token: string) => {
        set((s) => ({
          streamingStatus: null,
          messages: s.messages.map((m) =>
            m.id === assistantId ? { ...m, content: m.content + token } : m,
          ),
        }));
      },
      onImage: ({ imageBase64, mimeType }: { imageBase64: string; mimeType: string }) => {
        const imageUri = `data:${mimeType};base64,${imageBase64}`;
        set((s) => ({
          streamingStatus: null,
          messages: s.messages.map((m) =>
            m.id === assistantId ? { ...m, imageUri } : m,
          ),
        }));
      },
      onDone: (data: {
        usage: { inputTokens: number; outputTokens: number };
        costUSD: number;
        latencyMs: number;
        conversationId?: string;
      }) => {
        if (data.conversationId) {
          capturedConversationId = data.conversationId;
          conversationState.setActiveConversationId(data.conversationId);
        }
        const content = get().messages.find((m) => m.id === assistantId)?.content ?? "";
        set((s) => ({
          isStreaming: false,
          streamingMessageId: null,
          streamingStatus: null,
          costUSD: data.costUSD,
          messages: s.messages.map((m) =>
            m.id === assistantId ? { ...m, costUSD: data.costUSD } : m,
          ),
        }));
        void persistLocalTurn(content, data.costUSD);
        void useSpendStore.getState().fetch();
        void conversationState.refreshAfterTurn();
      },
      onError: (error: string) => {
        set((s) => ({
          isStreaming: false,
          streamingMessageId: null,
          streamingStatus: null,
          error,
          messages: s.messages.map((m) =>
            m.id === assistantId ? { ...m, error, content: m.content || error } : m,
          ),
        }));
      },
    };

    const runRoute = async (routingDecision?: import("@promptos/shared").RoutingBotDecision) => {
      await api.routePrompt(userText, streamCallbacks, {
        ...routeOptions,
        routingDecision,
      });
    };

    const tryOfflineLocal = async (reason: "api_offline" | "api_unreachable"): Promise<boolean> => {
      const { getOfflineLocalEnabled, buildOfflineExecutePayload } = await import("../lib/localLlama/offline");
      const { isModelDownloaded, getStoredModelId } = await import("../lib/localLlama/engine");

      if (!(await getOfflineLocalEnabled())) return false;
      if (!(await isModelDownloaded())) return false;

      if (apiAttachments && apiAttachments.length > 0) {
        streamCallbacks.onError(
          "On-device Llama cannot analyze images without the API. Remove the attachment or connect a cloud provider.",
        );
        return true;
      }

      const modelId = await getStoredModelId();
      const offlineReason =
        reason === "api_offline"
          ? "API offline — using on-device Llama"
          : "API unreachable — using on-device Llama";
      const offlineRouting: RoutingDecision = {
        selectedTool: "local_llama",
        selectedModel: modelId,
        thinkingLevel: effectiveThinking,
        estimatedCost: 0,
        reasoning: offlineReason,
        alternatives: [],
        tokenBudget: 4096,
      };

      capturedRouting = offlineRouting;
      streamCallbacks.onRouting({
        classification: {
          intent: "conversation",
          confidence: 1,
          complexity: "low",
          estimatedTokens: Math.ceil(userText.length / 4),
          requiresBrowsing: false,
          requiresLongContext: false,
          requiresVision: false,
          isAgentTask: false,
          wantsImageGeneration: false,
        },
        routing: offlineRouting,
        conversationId: conversationId ?? undefined,
      });

      const payload = await buildOfflineExecutePayload({
        userPrompt: userText,
        conversationHistory: history,
        conversationId,
        userSystemInstructions: useAuthStore.getState().profile?.systemInstructions,
      });
      streamCallbacks.onLocalExecute(payload);
      return true;
    };

    const { useApiHealthStore } = await import("./apiHealthStore");
    if (useApiHealthStore.getState().status === "offline" && (await tryOfflineLocal("api_offline"))) {
      return;
    }

    try {
      await runRoute();
    } catch {
      if (await tryOfflineLocal("api_unreachable")) return;
      streamCallbacks.onError(
        "Cannot reach the API. Download on-device Llama and enable “Use when offline” in Tools.",
      );
    }
  },

  postAgentResult: (summary: string) => {
    const assistantMessage: ChatMessage = {
      id: newMessageId(),
      role: "assistant",
      content: summary,
      timestamp: new Date().toISOString(),
    };
    set((s) => ({ messages: [...s.messages, assistantMessage] }));
    void (async () => {
      const { useConversationStore } = await import("./conversationStore");
      const conversationId = useConversationStore.getState().activeConversationId;
      if (!conversationId) return;
      try {
        const { api } = await import("../lib/api");
        await api.appendConversationMessages(conversationId, [
          {
            id: assistantMessage.id,
            role: "assistant",
            content: summary,
            timestamp: assistantMessage.timestamp,
          },
        ]);
        void useConversationStore.getState().refreshAfterTurn();
      } catch {
        // non-blocking
      }
    })();
  },

  clearChat: () => {
    void (async () => {
      const { useConversationStore } = await import("./conversationStore");
      useConversationStore.getState().setActiveConversationId(null);
    })();
    set({
      messages: [],
      streamingMessageId: null,
      routing: null,
      classification: null,
      matchedSkills: [],
      lastCreatedSkill: null,
      costUSD: null,
      error: null,
    });
  },

  startNewChat: () => {
    void (async () => {
      const { useConversationStore } = await import("./conversationStore");
      useConversationStore.getState().setActiveConversationId(null);
    })();
    set({
      messages: [],
      prompt: "",
      streamingMessageId: null,
      routing: null,
      classification: null,
      matchedSkills: [],
      lastCreatedSkill: null,
      costUSD: null,
      error: null,
      pendingAttachments: [],
    });
  },

  loadMessages: (messages, conversationId) => {
    void (async () => {
      const { useConversationStore } = await import("./conversationStore");
      useConversationStore.getState().setActiveConversationId(conversationId);
    })();
    set({
      messages,
      prompt: "",
      streamingMessageId: null,
      isStreaming: false,
      routing: null,
      classification: null,
      matchedSkills: [],
      lastCreatedSkill: null,
      costUSD: null,
      error: null,
      pendingAttachments: [],
    });
  },

  createDocument: async () => {
    const { prompt, messages } = get();
    const lastUser = [...messages].reverse().find((m) => m.role === "user");
    const content = prompt.trim() || lastUser?.content;
    if (!content) return;

    const title = content.slice(0, 60).replace(/\n/g, " ");
    const userMessage: ChatMessage = {
      id: newMessageId(),
      role: "user",
      content: `Create a Google Doc: ${title}`,
      timestamp: new Date().toISOString(),
    };

    set((s) => ({ messages: [...s.messages, userMessage], prompt: "" }));

    try {
      const { api } = await import("../lib/api");
      const link = await api.createGoogleDocument(title, content);
      const assistantMessage: ChatMessage = {
        id: newMessageId(),
        role: "assistant",
        content: "Your document is ready.",
        timestamp: new Date().toISOString(),
        workspaceLink: link,
      };
      set((s) => ({ messages: [...s.messages, assistantMessage] }));
    } catch (err) {
      const assistantMessage: ChatMessage = {
        id: newMessageId(),
        role: "assistant",
        content: "",
        timestamp: new Date().toISOString(),
        error: err instanceof Error ? err.message : "Failed to create document",
      };
      set((s) => ({ messages: [...s.messages, assistantMessage] }));
    }
  },

  createSlides: async () => {
    const { prompt, messages } = get();
    const lastUser = [...messages].reverse().find((m) => m.role === "user");
    const content = prompt.trim() || lastUser?.content;
    if (!content) return;

    const title = content.slice(0, 60).replace(/\n/g, " ");
    const userMessage: ChatMessage = {
      id: newMessageId(),
      role: "user",
      content: `Create Google Slides: ${title}`,
      timestamp: new Date().toISOString(),
    };

    set((s) => ({ messages: [...s.messages, userMessage], prompt: "" }));

    try {
      const { api } = await import("../lib/api");
      const link = await api.createGoogleSlides(title, [
        { title, body: content },
      ]);
      const assistantMessage: ChatMessage = {
        id: newMessageId(),
        role: "assistant",
        content: "Your presentation is ready.",
        timestamp: new Date().toISOString(),
        workspaceLink: link,
      };
      set((s) => ({ messages: [...s.messages, assistantMessage] }));
    } catch (err) {
      const assistantMessage: ChatMessage = {
        id: newMessageId(),
        role: "assistant",
        content: "",
        timestamp: new Date().toISOString(),
        error: err instanceof Error ? err.message : "Failed to create slides",
      };
      set((s) => ({ messages: [...s.messages, assistantMessage] }));
    }
  },

  reset: () => set({
    prompt: "",
    messages: [],
    streamingMessageId: null,
    isStreaming: false,
    routing: null,
    classification: null,
    matchedSkills: [],
    lastCreatedSkill: null,
    costUSD: null,
    error: null,
    thinkingLevel: null,
    pendingAttachments: [],
  }),
}));

interface SkillsState {
  skills: import("@promptos/shared").Skill[];
  isLoading: boolean;
  error: string | null;
  fetch: () => Promise<void>;
  create: (data: { name: string; description: string; content: string; triggers?: string[] }) => Promise<void>;
  update: (skillId: string, patch: Partial<Pick<import("@promptos/shared").Skill, "name" | "description" | "content" | "triggers" | "isEnabled">>) => Promise<void>;
  toggle: (skillId: string, isEnabled: boolean) => Promise<void>;
  remove: (skillId: string) => Promise<void>;
}

export const useSkillsStore = create<SkillsState>((set, get) => ({
  skills: [],
  isLoading: false,
  error: null,

  fetch: async () => {
    set({ isLoading: true, error: null });
    try {
      const { api } = await import("../lib/api");
      const data = await api.getSkills();
      set({ skills: data.skills, isLoading: false });
    } catch (err) {
      set({ error: err instanceof Error ? err.message : "Failed to load skills", isLoading: false });
    }
  },

  create: async (data) => {
    const { api } = await import("../lib/api");
    const { skill } = await api.createSkill(data);
    set({ skills: [skill, ...get().skills] });
  },

  toggle: async (skillId, isEnabled) => {
    const { api } = await import("../lib/api");
    const { skill } = await api.updateSkill(skillId, { isEnabled });
    set({ skills: get().skills.map((s) => (s.id === skillId ? skill : s)) });
  },

  update: async (skillId, patch) => {
    const { api } = await import("../lib/api");
    const { skill } = await api.updateSkill(skillId, patch);
    set({ skills: get().skills.map((s) => (s.id === skillId ? skill : s)) });
  },

  remove: async (skillId) => {
    const { api } = await import("../lib/api");
    await api.deleteSkill(skillId);
    set({ skills: get().skills.filter((s) => s.id !== skillId) });
  },
}));
