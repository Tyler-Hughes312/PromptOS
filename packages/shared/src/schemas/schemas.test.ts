import { describe, expect, it } from "vitest";
import {
  AgentConfirmSchema,
  AgentExecuteSchema,
  AgentPlanRequestSchema,
  AppendMessagesSchema,
  ConnectSubscriptionSchema,
  CreateSkillSchema,
  CreateWorkspaceDocSchema,
  CreateWorkspaceSheetSchema,
  CreateWorkspaceSlidesSchema,
  GenerateSkillSchema,
  HealthResponseSchema,
  RoutePromptSchema,
  UpdateConversationSchema,
  UpdateProfileSchema,
} from "./index.js";

describe("HealthResponseSchema", () => {
  it("accepts valid health payload", () => {
    const result = HealthResponseSchema.safeParse({
      status: "ok",
      version: "1.0.0",
      timestamp: new Date().toISOString(),
    });
    expect(result.success).toBe(true);
  });

  it("rejects invalid status", () => {
    const result = HealthResponseSchema.safeParse({
      status: "down",
      version: "1.0.0",
      timestamp: new Date().toISOString(),
    });
    expect(result.success).toBe(false);
  });
});

describe("RoutePromptSchema", () => {
  it("accepts minimal prompt", () => {
    const result = RoutePromptSchema.safeParse({ prompt: "Hello" });
    expect(result.success).toBe(true);
  });

  it("rejects empty prompt", () => {
    const result = RoutePromptSchema.safeParse({ prompt: "" });
    expect(result.success).toBe(false);
  });
});

describe("UpdateConversationSchema", () => {
  it("accepts title update", () => {
    const result = UpdateConversationSchema.safeParse({ title: "My chat" });
    expect(result.success).toBe(true);
  });
});

describe("ConnectSubscriptionSchema", () => {
  it("requires api key for cloud providers", () => {
    const result = ConnectSubscriptionSchema.safeParse({ toolId: "openai" });
    expect(result.success).toBe(false);
  });

  it("allows local_llama without api key", () => {
    const result = ConnectSubscriptionSchema.safeParse({
      toolId: "local_llama",
      preferredModel: "llama-3.2-3b",
    });
    expect(result.success).toBe(true);
  });
});

describe("CreateWorkspaceSheetSchema", () => {
  it("accepts valid sheet payload", () => {
    const result = CreateWorkspaceSheetSchema.safeParse({
      title: "Budget",
      headers: ["Category", "Amount"],
      rows: [["Food", "120"], ["Rent", "1500"]],
    });
    expect(result.success).toBe(true);
  });

  it("rejects empty headers", () => {
    const result = CreateWorkspaceSheetSchema.safeParse({
      title: "Budget",
      headers: [],
      rows: [],
    });
    expect(result.success).toBe(false);
  });
});

describe("CreateWorkspaceDocSchema", () => {
  it("accepts doc payload", () => {
    const result = CreateWorkspaceDocSchema.safeParse({
      title: "Notes",
      content: "Hello world",
    });
    expect(result.success).toBe(true);
  });
});

describe("CreateWorkspaceSlidesSchema", () => {
  it("accepts slides payload", () => {
    const result = CreateWorkspaceSlidesSchema.safeParse({
      title: "Deck",
      slides: [{ title: "Intro", body: "Welcome" }],
    });
    expect(result.success).toBe(true);
  });
});

describe("Agent schemas", () => {
  it("validates plan request", () => {
    expect(AgentPlanRequestSchema.safeParse({ goal: "Find flights" }).success).toBe(true);
  });

  it("validates execute payload", () => {
    expect(
      AgentExecuteSchema.safeParse({
        taskId: "550e8400-e29b-41d4-a716-446655440000",
        approvedSteps: ["step-1"],
      }).success,
    ).toBe(true);
  });

  it("validates confirm payload", () => {
    expect(
      AgentConfirmSchema.safeParse({
        taskId: "550e8400-e29b-41d4-a716-446655440000",
        stepId: "click-submit",
        approved: true,
      }).success,
    ).toBe(true);
  });
});

describe("Skill schemas", () => {
  it("validates create skill", () => {
    const result = CreateSkillSchema.safeParse({
      name: "formal-tone",
      description: "Always reply formally",
      content: "Use formal business language.",
    });
    expect(result.success).toBe(true);
  });

  it("rejects invalid skill name", () => {
    const result = CreateSkillSchema.safeParse({
      name: "Formal Tone",
      description: "Bad name",
      content: "Content",
    });
    expect(result.success).toBe(false);
  });

  it("validates generate skill", () => {
    const result = GenerateSkillSchema.safeParse({ prompt: "Save this behavior" });
    expect(result.success).toBe(true);
  });
});

describe("UpdateProfileSchema", () => {
  it("accepts partial profile updates", () => {
    const result = UpdateProfileSchema.safeParse({
      displayName: "Tyler",
      routerEnabled: true,
    });
    expect(result.success).toBe(true);
  });
});

describe("AppendMessagesSchema", () => {
  it("accepts message batch", () => {
    const result = AppendMessagesSchema.safeParse({
      messages: [
        {
          id: "m1",
          role: "user",
          content: "Hi",
          timestamp: new Date().toISOString(),
        },
      ],
    });
    expect(result.success).toBe(true);
  });
});
