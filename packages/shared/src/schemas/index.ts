import { z } from "zod";

export const ToolIdSchema = z.enum([
  "openai",
  "anthropic",
  "gemini",
  "perplexity",
  "groq",
  "mistral",
  "xai",
  "local_llama",
]);

export const HealthResponseSchema = z.object({
  status: z.literal("ok"),
  version: z.string(),
  timestamp: z.string().datetime(),
});

export const ThinkingLevelSchema = z.enum(["fast", "balanced", "deep"]);

export const RouterPreferenceSchema = z.enum(["local", "cloud", "auto"]);

export const RoutingActionSchema = z.enum([
  "chat",
  "image_generate",
  "image_analyze",
  "document",
  "agent",
  "local_execute",
]);

export const WorkspaceDocTypeSchema = z.enum(["doc", "docx", "slides", "sheet", "markdown", "pdf"]);

export const RoutingBotDecisionSchema = z.object({
  intent: z.enum([
    "writing",
    "coding",
    "reasoning",
    "search",
    "image",
    "audio",
    "video",
    "agent",
    "conversation",
    "fast",
  ]),
  action: RoutingActionSchema,
  docType: WorkspaceDocTypeSchema.optional(),
  selectedTool: ToolIdSchema,
  selectedModel: z.string().min(1),
  reasoning: z.string(),
  wantsImageGeneration: z.boolean(),
  requiresVision: z.boolean(),
});

const AttachmentSchema = z.object({
  mimeType: z.enum(["image/jpeg", "image/png", "image/webp", "image/gif"]),
  data: z.string().min(1).max(6_000_000),
});

export const RoutePromptSchema = z.object({
  prompt: z.string().min(1).max(100000),
  conversationId: z.string().uuid().optional(),
  conversationHistory: z
    .array(
      z.object({
        role: z.enum(["user", "assistant", "system"]),
        content: z.string(),
      }),
    )
    .optional(),
  thinkingLevel: ThinkingLevelSchema.optional(),
  /** @deprecated Use thinkingLevel: "fast" instead */
  preferSpeed: z.boolean().optional(),
  attachments: z.array(AttachmentSchema).max(4).optional(),
  routingDecision: RoutingBotDecisionSchema.optional(),
});

export const UpdateConversationSchema = z.object({
  title: z.string().min(1).max(120).optional(),
});

export const AppendMessagesSchema = z.object({
  messages: z
    .array(
      z.object({
        id: z.string().min(1),
        role: z.enum(["user", "assistant"]),
        content: z.string().max(50000),
        timestamp: z.string(),
        hasImage: z.boolean().optional(),
        imageMimeType: z.string().optional(),
        imageData: z.string().max(2_800_000).optional(),
        costUSD: z.number().nullable().optional(),
        error: z.string().nullable().optional(),
        workspaceLink: z
          .object({
            type: WorkspaceDocTypeSchema,
            title: z.string(),
            url: z.string(),
            content: z.string().optional(),
          })
          .nullable()
          .optional(),
        routing: z
          .object({
            selectedTool: ToolIdSchema,
            selectedModel: z.string(),
            thinkingLevel: ThinkingLevelSchema,
          })
          .nullable()
          .optional(),
      }),
    )
    .min(1)
    .max(10),
});

export const ConnectSubscriptionSchema = z
  .object({
    toolId: ToolIdSchema,
    apiKey: z.string().min(8).optional(),
    preferredModel: z.string().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.toolId === "local_llama") return;
    if (!data.apiKey) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "API key is required for cloud providers",
        path: ["apiKey"],
      });
    }
  });

export const DisconnectSubscriptionSchema = z.object({
  toolId: ToolIdSchema,
});

export const UpdateSubscriptionModelsSchema = z.object({
  toolId: ToolIdSchema,
  enabledModels: z.array(z.string().min(1)).min(1),
});

export const AgentPlanRequestSchema = z.object({
  goal: z.string().min(1).max(5000),
});

export const AgentExecuteSchema = z.object({
  taskId: z.string().uuid(),
  approvedSteps: z.array(z.string()),
});

export const AgentConfirmSchema = z.object({
  taskId: z.string().uuid(),
  stepId: z.string().min(1),
  approved: z.boolean(),
});

export const AgentSessionStatusSchema = z.enum([
  "planning",
  "awaiting_approval",
  "awaiting_confirmation",
  "running",
  "completed",
  "failed",
  "cancelled",
]);

export const AgentMissionSummarySchema = z.object({
  taskId: z.string().uuid(),
  goal: z.string(),
  status: AgentSessionStatusSchema,
  startedAt: z.string(),
  completedAt: z.string().optional(),
  stepCount: z.number().int().nonnegative(),
  completedSteps: z.number().int().nonnegative(),
});

export const AgentMissionListSchema = z.object({
  missions: z.array(AgentMissionSummarySchema),
});

export const VerifyTokenSchema = z.object({
  idToken: z.string().min(1),
});

export const UpdateProfileSchema = z.object({
  displayName: z.string().min(1).max(64).optional(),
  onboardingComplete: z.boolean().optional(),
  defaultThinkingLevel: ThinkingLevelSchema.optional(),
  systemInstructions: z.string().max(8000).optional(),
  routerPreference: RouterPreferenceSchema.optional(),
  routerEnabled: z.boolean().optional(),
});

export const GoogleConnectSchema = z.object({
  code: z.string().min(1),
  redirectUri: z.string().min(1),
});

export const CreateWorkspaceDocSchema = z.object({
  title: z.string().min(1).max(200),
  content: z.string().min(1).max(50000),
});

export const CreateWorkspaceSlidesSchema = z.object({
  title: z.string().min(1).max(200),
  slides: z
    .array(
      z.object({
        title: z.string().min(1).max(200),
        body: z.string().max(5000),
      }),
    )
    .min(1)
    .max(20),
});

export const CreateWorkspaceSheetSchema = z.object({
  title: z.string().min(1).max(200),
  headers: z.array(z.string().min(1).max(100)).min(1).max(50),
  rows: z.array(z.array(z.string().max(500)).max(50)).max(500),
});

export const SkillSourceSchema = z.enum(["user", "bot"]);

export const CreateSkillSchema = z.object({
  name: z
    .string()
    .min(1)
    .max(64)
    .regex(/^[a-z0-9-]+$/, "Name must be kebab-case"),
  description: z.string().min(1).max(500),
  content: z.string().min(1).max(20000),
  triggers: z.array(z.string().min(1).max(64)).max(20).optional(),
  isEnabled: z.boolean().optional(),
});

export const UpdateSkillSchema = z.object({
  name: z
    .string()
    .min(1)
    .max(64)
    .regex(/^[a-z0-9-]+$/, "Name must be kebab-case")
    .optional(),
  description: z.string().min(1).max(500).optional(),
  content: z.string().min(1).max(20000).optional(),
  triggers: z.array(z.string().min(1).max(64)).max(20).optional(),
  isEnabled: z.boolean().optional(),
});

export const GenerateSkillSchema = z.object({
  prompt: z.string().min(1).max(10000),
  response: z.string().min(1).max(50000).optional(),
  source: SkillSourceSchema.optional(),
});
