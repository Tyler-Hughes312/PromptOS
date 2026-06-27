export type Intent =
  | "writing"
  | "coding"
  | "reasoning"
  | "search"
  | "image"
  | "audio"
  | "video"
  | "agent"
  | "conversation"
  | "fast";

export type Complexity = "low" | "medium" | "high";

export type ThinkingLevel = "fast" | "balanced" | "deep";

export interface PromptAttachment {
  mimeType: string;
  data: string;
}

export type ToolId =
  | "openai"
  | "anthropic"
  | "gemini"
  | "perplexity"
  | "groq"
  | "mistral"
  | "xai"
  | "local_llama";

export type AgentAction =
  | "browse"
  | "navigate"
  | "search"
  | "write"
  | "code"
  | "extract"
  | "fill_form"
  | "click"
  | "summarize";

export type AgentStepStatus = "pending" | "running" | "completed" | "failed" | "skipped";

export type AgentSessionStatus =
  | "planning"
  | "awaiting_approval"
  | "awaiting_confirmation"
  | "running"
  | "completed"
  | "failed"
  | "cancelled";

export interface AgentFormField {
  selector: string;
  value: string;
  label?: string;
}

export interface AgentStepMetadata {
  fields?: AgentFormField[];
  searchQuery?: string;
}

export interface AgentSuggestPayload {
  goal: string;
  classification: ClassificationResult;
  suggestedTool: ToolId;
}

export interface AgentConfirmPayload {
  taskId: string;
  stepId: string;
  summary: string;
  screenshot?: string;
}

export interface ClassificationResult {
  intent: Intent;
  confidence: number;
  complexity: Complexity;
  estimatedTokens: number;
  requiresBrowsing: boolean;
  requiresLongContext: boolean;
  requiresVision: boolean;
  isAgentTask: boolean;
  wantsImageGeneration: boolean;
}

export type RoutingAction =
  | "chat"
  | "image_generate"
  | "image_analyze"
  | "document"
  | "agent"
  | "local_execute";

export type RouterPreference = "local" | "cloud" | "auto";

export interface RoutingBotDecision {
  intent: Intent;
  action: RoutingAction;
  docType?: WorkspaceDocType;
  selectedTool: ToolId;
  selectedModel: string;
  reasoning: string;
  wantsImageGeneration: boolean;
  requiresVision: boolean;
}

export interface RoutingDecision {
  selectedTool: ToolId;
  selectedModel: string;
  reasoning: string;
  thinkingLevel: ThinkingLevel;
  estimatedCost: number;
  alternatives: Array<{ tool: ToolId; model: string; estimatedCost: number }>;
  tokenBudget: number;
}

export interface ConnectedTool {
  toolId: ToolId;
  name: string;
  modelsAvailable: string[];
  /** Models eligible for routing; defaults to all modelsAvailable when unset */
  enabledModels?: string[];
  isActive: boolean;
  connectedAt: string;
  lastUsedAt?: string;
  monthlyCost?: number;
}

export interface UserProfile {
  uid: string;
  email: string;
  displayName?: string;
  createdAt: string;
  updatedAt: string;
  lastLoginAt: string;
  onboardingComplete: boolean;
  defaultThinkingLevel?: ThinkingLevel;
  /** Custom instructions prepended to every routed prompt */
  systemInstructions?: string;
  /** LLM routing bot: local / cloud / auto */
  routerPreference?: RouterPreference;
  /** When false, use keyword classifier instead of routing bot */
  routerEnabled?: boolean;
}

export interface ConversationSummary {
  id: string;
  title: string;
  preview: string;
  messageCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface StoredChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: string;
  hasImage?: boolean;
  imageMimeType?: string;
  imageData?: string;
  costUSD?: number | null;
  error?: string | null;
  workspaceLink?: WorkspaceLink | null;
  routing?: Pick<RoutingDecision, "selectedTool" | "selectedModel" | "thinkingLevel"> | null;
}

export interface Message {
  role: "user" | "assistant" | "system";
  content: string;
}

export type WorkspaceDocType = "doc" | "docx" | "slides" | "sheet" | "markdown" | "pdf";

export interface WorkspaceLink {
  type: WorkspaceDocType;
  title: string;
  url: string;
  /** Inline content for markdown exports and previews */
  content?: string;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: string;
  imageUri?: string | null;
  attachmentUris?: string[];
  workspaceLink?: WorkspaceLink | null;
  routing?: RoutingDecision | null;
  agentSuggest?: AgentSuggestPayload | null;
  costUSD?: number | null;
  error?: string | null;
}

export interface GoogleConnectionStatus {
  connected: boolean;
  email?: string;
  isDevMode?: boolean;
}

export interface AgentStep {
  stepId: string;
  action: AgentAction;
  description: string;
  tool: ToolId;
  requiresConfirmation: boolean;
  status?: AgentStepStatus;
  result?: string;
  metadata?: AgentStepMetadata;
}

export interface AgentPlan {
  taskId: string;
  goal: string;
  steps: AgentStep[];
}

export interface AgentMissionSummary {
  taskId: string;
  goal: string;
  status: AgentSessionStatus;
  startedAt: string;
  completedAt?: string;
  stepCount: number;
  completedSteps: number;
}

export interface AgentStepUpdate {
  stepId: string;
  status: string;
  result?: string;
  screenshot?: string;
}

export interface UsageEvent {
  toolId: ToolId;
  model: string;
  inputTokens: number;
  outputTokens: number;
  costUSD: number;
  timestamp: string;
}

export interface SpendBreakdown {
  totalUSD: number;
  byTool: Record<string, number>;
  promptCount: number;
}

export type SkillSource = "user" | "bot";

export interface Skill {
  id: string;
  name: string;
  description: string;
  content: string;
  source: SkillSource;
  isEnabled: boolean;
  triggers: string[];
  createdAt: string;
  updatedAt: string;
}

export type SseEventType =
  | "routing"
  | "token"
  | "image"
  | "done"
  | "error"
  | "agent_step"
  | "agent_suggest"
  | "agent_confirm"
  | "skills"
  | "skill_created"
  | "workspace_link"
  | "local_execute"
  | "local_route";

export interface LocalRoutePayload {
  systemPrompt: string;
  userPrompt: string;
  conversationId?: string;
}

export interface LocalExecutePayload {
  model: string;
  systemPrompt: string;
  userPrompt: string;
  conversationHistory?: Message[];
  conversationId?: string;
}

export interface SseEvent {
  type: SseEventType;
  data: unknown;
}
