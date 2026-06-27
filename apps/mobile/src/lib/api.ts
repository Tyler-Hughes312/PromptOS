import type {
  AgentPlan,
  AgentSuggestPayload,
  ChatMessage,
  ClassificationResult,
  ConnectedTool,
  ConversationSummary,
  GoogleConnectionStatus,
  LocalExecutePayload,
  LocalRoutePayload,
  PromptAttachment,
  RoutingBotDecision,
  RoutingDecision,
  Skill,
  SseEvent,
  StoredChatMessage,
  ThinkingLevel,
  ToolId,
  UserProfile,
  WorkspaceLink,
} from "@promptos/shared";
import { getIdToken } from "./firebase";
import { getApiUrl } from "./apiUrl";

export { getApiUrl, getApiUrlHint, getExpoDevHost, isExpoGoClient } from "./apiUrl";

async function authHeaders(): Promise<Record<string, string>> {
  const token = await getIdToken();
  return {
    "Content-Type": "application/json",
    Authorization: token ? `Bearer ${token}` : "Bearer dev:dev-user",
  };
}

async function readJson<T>(res: Response): Promise<T> {
  const text = await res.text();
  if (!text) {
    throw new Error(`Empty response (${res.status}) from API`);
  }
  try {
    return JSON.parse(text) as T;
  } catch {
    const html = text.trimStart().startsWith("<");
    throw new Error(
      html
        ? `API returned HTML instead of JSON (${res.status}). Ensure the API is running at ${getApiUrl()} — restart with pnpm dev:api if you recently pulled changes.`
        : `Invalid API response (${res.status}): ${text.replace(/\s+/g, " ").slice(0, 120)}`,
    );
  }
}

export async function checkHealth() {
  const res = await fetch(`${getApiUrl()}/health`);
  if (!res.ok) throw new Error("Health check failed");
  return res.json();
}

export async function getSubscriptions(): Promise<{
  tools: ConnectedTool[];
  totalMonthlyEstimate: number;
}> {
  const res = await fetch(`${getApiUrl()}/api/subscriptions`, {
    headers: await authHeaders(),
  });
  if (!res.ok) throw new Error("Failed to fetch subscriptions");
  return res.json();
}

export async function connectTool(
  toolId: ToolId,
  apiKey: string,
): Promise<{ success: boolean; modelsAvailable: string[] }> {
  const res = await fetch(`${getApiUrl()}/api/subscriptions/connect`, {
    method: "POST",
    headers: await authHeaders(),
    body: JSON.stringify({ toolId, apiKey }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error ?? "Connection failed");
  return data;
}

export async function connectLocalTool(
  preferredModel: string,
): Promise<{ success: boolean; modelsAvailable: string[] }> {
  const res = await fetch(`${getApiUrl()}/api/subscriptions/connect`, {
    method: "POST",
    headers: await authHeaders(),
    body: JSON.stringify({ toolId: "local_llama", preferredModel }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error ?? "Connection failed");
  return data;
}

export async function disconnectTool(toolId: ToolId): Promise<void> {
  const res = await fetch(`${getApiUrl()}/api/subscriptions/disconnect`, {
    method: "DELETE",
    headers: await authHeaders(),
    body: JSON.stringify({ toolId }),
  });
  if (!res.ok) throw new Error("Failed to disconnect");
}

export async function updateSubscriptionModels(
  toolId: ToolId,
  enabledModels: string[],
): Promise<{ success: boolean; enabledModels: string[]; modelsAvailable?: string[] }> {
  const res = await fetch(`${getApiUrl()}/api/subscriptions/models`, {
    method: "PATCH",
    headers: await authHeaders(),
    body: JSON.stringify({ toolId, enabledModels }),
  });
  const data = await readJson<{ error?: string; success: boolean; enabledModels: string[]; modelsAvailable?: string[] }>(res);
  if (!res.ok) throw new Error(data.error ?? "Failed to update models");
  return data;
}

export async function refreshSubscriptionModels(
  toolId: ToolId,
): Promise<{ success: boolean; modelsAvailable: string[]; enabledModels: string[] }> {
  const res = await fetch(`${getApiUrl()}/api/subscriptions/refresh-models`, {
    method: "POST",
    headers: await authHeaders(),
    body: JSON.stringify({ toolId }),
  });
  const data = await readJson<{ error?: string; success: boolean; modelsAvailable: string[]; enabledModels: string[] }>(res);
  if (!res.ok) throw new Error(data.error ?? "Failed to refresh models");
  return data;
}

export async function refreshAllSubscriptionModels(): Promise<{
  success: boolean;
  tools: Array<{ toolId: ToolId; modelsAvailable: string[]; enabledModels: string[] }>;
}> {
  const res = await fetch(`${getApiUrl()}/api/subscriptions/refresh-all`, {
    method: "POST",
    headers: await authHeaders(),
  });
  const data = await readJson<{ error?: string; success: boolean; tools: Array<{ toolId: ToolId; modelsAvailable: string[]; enabledModels: string[] }> }>(res);
  if (!res.ok) throw new Error(data.error ?? "Failed to refresh models");
  return data;
}

export interface StreamCallbacks {
  onRouting: (data: {
    classification: ClassificationResult;
    routing: RoutingDecision;
    conversationId?: string;
  }) => void;
  onSkills?: (data: { matched: Array<{ id: string; name: string; source: string }> }) => void;
  onSkillCreated?: (skill: Skill) => void;
  onWorkspaceLink?: (link: WorkspaceLink) => void;
  onLocalExecute?: (payload: LocalExecutePayload) => void;
  onLocalRoute?: (payload: LocalRoutePayload) => void | Promise<void>;
  onAgentSuggest?: (payload: AgentSuggestPayload) => void;
  onToken: (token: string) => void;
  onImage: (data: { imageBase64: string; mimeType: string }) => void;
  onDone: (data: {
    usage: { inputTokens: number; outputTokens: number };
    costUSD: number;
    latencyMs: number;
    conversationId?: string;
  }) => void;
  onError: (error: string) => void;
}

export async function routePrompt(
  prompt: string,
  callbacks: StreamCallbacks,
  options?: {
    preferSpeed?: boolean;
    thinkingLevel?: ThinkingLevel;
    attachments?: PromptAttachment[];
    conversationHistory?: Array<{ role: string; content: string }>;
    conversationId?: string | null;
    routingDecision?: RoutingBotDecision;
  },
): Promise<void> {
  const res = await fetch(`${getApiUrl()}/api/route`, {
    method: "POST",
    headers: await authHeaders(),
    body: JSON.stringify({
      prompt,
      preferSpeed: options?.preferSpeed,
      thinkingLevel: options?.thinkingLevel,
      attachments: options?.attachments,
      conversationHistory: options?.conversationHistory,
      conversationId: options?.conversationId ?? undefined,
      routingDecision: options?.routingDecision,
    }),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: "Request failed" }));
    callbacks.onError(err.error ?? "Request failed");
    return;
  }

  const reader = res.body?.getReader();
  if (!reader) {
    callbacks.onError("Streaming not supported");
    return;
  }

  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";

    for (const line of lines) {
      if (!line.startsWith("data: ")) continue;
      try {
        const event = JSON.parse(line.slice(6)) as SseEvent;
        switch (event.type) {
          case "routing":
            callbacks.onRouting(event.data as { classification: ClassificationResult; routing: RoutingDecision });
            break;
          case "skills":
            callbacks.onSkills?.(event.data as { matched: Array<{ id: string; name: string; source: string }> });
            break;
          case "skill_created":
            callbacks.onSkillCreated?.((event.data as { skill: Skill }).skill);
            break;
          case "workspace_link":
            callbacks.onWorkspaceLink?.((event.data as { link: WorkspaceLink }).link);
            break;
          case "local_execute":
            callbacks.onLocalExecute?.(event.data as LocalExecutePayload);
            break;
          case "local_route":
            await callbacks.onLocalRoute?.(event.data as LocalRoutePayload);
            break;
          case "agent_suggest":
            callbacks.onAgentSuggest?.(event.data as AgentSuggestPayload);
            break;
          case "token":
            callbacks.onToken((event.data as { token: string }).token);
            break;
          case "image":
            callbacks.onImage(event.data as { imageBase64: string; mimeType: string });
            break;
          case "done":
            callbacks.onDone(event.data as { usage: { inputTokens: number; outputTokens: number }; costUSD: number; latencyMs: number });
            break;
          case "error":
            callbacks.onError((event.data as { message: string }).message);
            break;
        }
      } catch {
        // skip malformed
      }
    }
  }
}

export async function createAgentPlan(goal: string): Promise<{ taskId: string; plan: AgentPlan }> {
  const res = await fetch(`${getApiUrl()}/api/agent/plan`, {
    method: "POST",
    headers: await authHeaders(),
    body: JSON.stringify({ goal }),
  });
  const body = await res.json();
  if (!res.ok) throw new Error(body.error ?? "Failed to create plan");
  return body;
}

export async function listAgentMissions(): Promise<{ missions: import("@promptos/shared").AgentMissionSummary[] }> {
  const res = await fetch(`${getApiUrl()}/api/agent/missions`, { headers: await authHeaders() });
  if (!res.ok) throw new Error("Failed to list missions");
  return res.json();
}

export async function getAgentSession(taskId: string): Promise<Record<string, unknown>> {
  const res = await fetch(`${getApiUrl()}/api/agent/session/${taskId}`, { headers: await authHeaders() });
  if (!res.ok) throw new Error("Failed to load mission");
  return res.json();
}

export async function cancelAgentSession(taskId: string): Promise<void> {
  const res = await fetch(`${getApiUrl()}/api/agent/session/${taskId}`, {
    method: "DELETE",
    headers: await authHeaders(),
  });
  if (!res.ok) throw new Error("Failed to cancel mission");
}

export async function executeAgentPlan(
  taskId: string,
  approvedSteps: string[],
  onStep: (update: unknown) => void,
  onConfirm?: (payload: import("@promptos/shared").AgentConfirmPayload) => void,
): Promise<{ paused?: boolean; finalAnswer?: string }> {
  const res = await fetch(`${getApiUrl()}/api/agent/execute`, {
    method: "POST",
    headers: await authHeaders(),
    body: JSON.stringify({ taskId, approvedSteps }),
  });

  if (!res.ok) throw new Error("Failed to execute agent");

  const reader = res.body?.getReader();
  if (!reader) return {};

  const decoder = new TextDecoder();
  let buffer = "";
  let result: { paused?: boolean; finalAnswer?: string } = {};

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";
    for (const line of lines) {
      if (!line.startsWith("data: ")) continue;
      try {
        const event = JSON.parse(line.slice(6)) as SseEvent;
        if (event.type === "agent_step") onStep(event.data);
        if (event.type === "agent_confirm") onConfirm?.(event.data as import("@promptos/shared").AgentConfirmPayload);
        if (event.type === "done") {
          const data = event.data as { paused?: boolean; finalAnswer?: string };
          result = { paused: data.paused, finalAnswer: data.finalAnswer };
        }
      } catch {
        // skip
      }
    }
  }

  return result;
}

export async function confirmAgentStep(
  taskId: string,
  stepId: string,
  approved: boolean,
  onStep: (update: unknown) => void,
): Promise<{ finalAnswer?: string }> {
  const res = await fetch(`${getApiUrl()}/api/agent/confirm`, {
    method: "POST",
    headers: await authHeaders(),
    body: JSON.stringify({ taskId, stepId, approved }),
  });

  if (!res.ok) throw new Error("Failed to confirm agent step");

  const reader = res.body?.getReader();
  if (!reader) return {};

  const decoder = new TextDecoder();
  let buffer = "";
  let finalAnswer: string | undefined;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";
    for (const line of lines) {
      if (!line.startsWith("data: ")) continue;
      try {
        const event = JSON.parse(line.slice(6)) as SseEvent;
        if (event.type === "agent_step") onStep(event.data);
        if (event.type === "done") {
          finalAnswer = (event.data as { finalAnswer?: string }).finalAnswer;
        }
      } catch {
        // skip
      }
    }
  }

  return { finalAnswer };
}

export async function getSpendAnalytics() {
  const res = await fetch(`${getApiUrl()}/api/analytics/spend`, {
    headers: await authHeaders(),
  });
  if (!res.ok) throw new Error("Failed to fetch analytics");
  return res.json();
}

export async function syncProfile(): Promise<{ profile: UserProfile }> {
  const res = await fetch(`${getApiUrl()}/api/auth/sync`, {
    method: "POST",
    headers: await authHeaders(),
  });
  if (!res.ok) throw new Error("Failed to sync profile");
  return res.json();
}

export async function getProfile(): Promise<{ uid: string; email: string; profile: UserProfile }> {
  const res = await fetch(`${getApiUrl()}/api/auth/me`, { headers: await authHeaders() });
  if (!res.ok) throw new Error("Failed to fetch profile");
  return res.json();
}

export async function updateProfile(
  patch: Partial<
    Pick<
      UserProfile,
      | "displayName"
      | "onboardingComplete"
      | "defaultThinkingLevel"
      | "systemInstructions"
      | "routerPreference"
      | "routerEnabled"
    >
  >,
): Promise<{ profile: UserProfile }> {
  const res = await fetch(`${getApiUrl()}/api/auth/me`, {
    method: "PATCH",
    headers: await authHeaders(),
    body: JSON.stringify(patch),
  });
  const body = await res.json();
  if (!res.ok) throw new Error(body.error ?? "Failed to update profile");
  return body;
}

export async function deleteAccount(): Promise<void> {
  const res = await fetch(`${getApiUrl()}/api/auth/me`, {
    method: "DELETE",
    headers: await authHeaders(),
  });
  if (!res.ok) throw new Error("Failed to delete account");
}

export async function getSkills(): Promise<{ skills: Skill[] }> {
  const res = await fetch(`${getApiUrl()}/api/skills`, { headers: await authHeaders() });
  if (!res.ok) throw new Error("Failed to fetch skills");
  return res.json();
}

export async function getSkill(skillId: string): Promise<{ skill: Skill }> {
  const res = await fetch(`${getApiUrl()}/api/skills/${skillId}`, { headers: await authHeaders() });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error ?? "Failed to fetch skill");
  return data;
}

export async function createSkill(data: {
  name: string;
  description: string;
  content: string;
  triggers?: string[];
}): Promise<{ skill: Skill }> {
  const res = await fetch(`${getApiUrl()}/api/skills`, {
    method: "POST",
    headers: await authHeaders(),
    body: JSON.stringify(data),
  });
  const body = await res.json();
  if (!res.ok) throw new Error(body.error ?? "Failed to create skill");
  return body;
}

export async function updateSkill(
  skillId: string,
  patch: Partial<Pick<Skill, "name" | "description" | "content" | "triggers" | "isEnabled">>,
): Promise<{ skill: Skill }> {
  const res = await fetch(`${getApiUrl()}/api/skills/${skillId}`, {
    method: "PATCH",
    headers: await authHeaders(),
    body: JSON.stringify(patch),
  });
  const body = await res.json();
  if (!res.ok) throw new Error(body.error ?? "Failed to update skill");
  return body;
}

export async function deleteSkill(skillId: string): Promise<void> {
  const res = await fetch(`${getApiUrl()}/api/skills/${skillId}`, {
    method: "DELETE",
    headers: await authHeaders(),
  });
  if (!res.ok) throw new Error("Failed to delete skill");
}

export async function generateSkill(data: {
  prompt: string;
  response?: string;
}): Promise<{ skill: Skill }> {
  const res = await fetch(`${getApiUrl()}/api/skills/generate`, {
    method: "POST",
    headers: await authHeaders(),
    body: JSON.stringify(data),
  });
  const body = await res.json();
  if (!res.ok) throw new Error(body.error ?? "Failed to generate skill");
  return body;
}

export async function getGoogleStatus(): Promise<
  GoogleConnectionStatus & { oauthConfigured?: boolean }
> {
  const res = await fetch(`${getApiUrl()}/api/google/status`, { headers: await authHeaders() });
  if (!res.ok) throw new Error("Failed to fetch Google status");
  return res.json();
}

export async function getGoogleAuthUrl(
  redirectUri: string,
): Promise<{ url: string | null; devMode?: boolean; message?: string }> {
  const res = await fetch(
    `${getApiUrl()}/api/google/auth-url?redirectUri=${encodeURIComponent(redirectUri)}`,
    { headers: await authHeaders() },
  );
  if (!res.ok) throw new Error("Failed to get Google auth URL");
  return res.json();
}

export async function connectGoogle(code: string, redirectUri: string): Promise<{ email: string }> {
  const res = await fetch(`${getApiUrl()}/api/google/connect`, {
    method: "POST",
    headers: await authHeaders(),
    body: JSON.stringify({ code, redirectUri }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error ?? "Google connection failed");
  return data;
}

export async function connectGoogleDev(): Promise<{ email: string }> {
  const res = await fetch(`${getApiUrl()}/api/google/connect-dev`, {
    method: "POST",
    headers: await authHeaders(),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error ?? "Dev connect failed");
  return data;
}

export async function disconnectGoogle(): Promise<void> {
  const res = await fetch(`${getApiUrl()}/api/google/disconnect`, {
    method: "DELETE",
    headers: await authHeaders(),
  });
  if (!res.ok) throw new Error("Failed to disconnect Google");
}

export async function createGoogleDocument(title: string, content: string): Promise<WorkspaceLink> {
  const res = await fetch(`${getApiUrl()}/api/google/documents`, {
    method: "POST",
    headers: await authHeaders(),
    body: JSON.stringify({ title, content }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error ?? "Failed to create document");
  return data;
}

export async function createGoogleSlides(
  title: string,
  slides: Array<{ title: string; body: string }>,
): Promise<WorkspaceLink> {
  const res = await fetch(`${getApiUrl()}/api/google/slides`, {
    method: "POST",
    headers: await authHeaders(),
    body: JSON.stringify({ title, slides }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error ?? "Failed to create slides");
  return data;
}

export async function createGoogleSheet(
  title: string,
  headers: string[],
  rows: string[][],
): Promise<WorkspaceLink> {
  const res = await fetch(`${getApiUrl()}/api/google/sheets`, {
    method: "POST",
    headers: await authHeaders(),
    body: JSON.stringify({ title, headers, rows }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error ?? "Failed to create spreadsheet");
  return data;
}

export async function listConversations(): Promise<{ conversations: ConversationSummary[] }> {
  const res = await fetch(`${getApiUrl()}/api/conversations`, { headers: await authHeaders() });
  if (!res.ok) throw new Error("Failed to list conversations");
  return res.json();
}

export async function createConversation(title?: string): Promise<{
  conversation: ConversationSummary;
  messages: StoredChatMessage[];
}> {
  const res = await fetch(`${getApiUrl()}/api/conversations`, {
    method: "POST",
    headers: await authHeaders(),
    body: JSON.stringify(title ? { title } : {}),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error ?? "Failed to create conversation");
  return data;
}

export async function getConversation(conversationId: string): Promise<{
  conversation: ConversationSummary;
  messages: StoredChatMessage[];
}> {
  const res = await fetch(`${getApiUrl()}/api/conversations/${conversationId}`, {
    headers: await authHeaders(),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error ?? "Failed to load conversation");
  return data;
}

export async function updateConversation(
  conversationId: string,
  patch: { title?: string },
): Promise<{ conversation: ConversationSummary }> {
  const res = await fetch(`${getApiUrl()}/api/conversations/${conversationId}`, {
    method: "PATCH",
    headers: await authHeaders(),
    body: JSON.stringify(patch),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error ?? "Failed to update conversation");
  return data;
}

export async function deleteConversation(conversationId: string): Promise<void> {
  const res = await fetch(`${getApiUrl()}/api/conversations/${conversationId}`, {
    method: "DELETE",
    headers: await authHeaders(),
  });
  if (!res.ok) throw new Error("Failed to delete conversation");
}

export async function appendConversationMessages(
  conversationId: string,
  messages: StoredChatMessage[],
): Promise<{ conversation: ConversationSummary; messages: StoredChatMessage[] }> {
  const res = await fetch(`${getApiUrl()}/api/conversations/${conversationId}/messages`, {
    method: "POST",
    headers: await authHeaders(),
    body: JSON.stringify({ messages }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error ?? "Failed to save messages");
  return data;
}

export const api = {
  checkHealth,
  getSubscriptions,
  connectTool,
  connectLocalTool,
  disconnectTool,
  updateSubscriptionModels,
  refreshSubscriptionModels,
  refreshAllSubscriptionModels,
  routePrompt,
  createAgentPlan,
  listAgentMissions,
  getAgentSession,
  cancelAgentSession,
  executeAgentPlan,
  confirmAgentStep,
  getSpendAnalytics,
  syncProfile,
  getProfile,
  updateProfile,
  deleteAccount,
  getSkills,
  getSkill,
  createSkill,
  updateSkill,
  deleteSkill,
  generateSkill,
  getGoogleStatus,
  getGoogleAuthUrl,
  connectGoogle,
  connectGoogleDev,
  disconnectGoogle,
  createGoogleDocument,
  createGoogleSlides,
  createGoogleSheet,
  listConversations,
  createConversation,
  getConversation,
  updateConversation,
  deleteConversation,
  appendConversationMessages,
};
