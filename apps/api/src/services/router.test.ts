import { describe, expect, it } from "vitest";
import { classifyIntent } from "./classifier.js";
import { routeToModel } from "./router.js";
import type { SubscriptionMeta } from "./firestore.js";

function mockConnected(
  tools: Array<{ toolId: SubscriptionMeta["toolId"]; models: string[]; enabledModels?: string[] }>,
): SubscriptionMeta[] {
  return tools.map((t) => ({
    toolId: t.toolId,
    name: t.toolId,
    isActive: true,
    modelsAvailable: t.models,
    enabledModels: t.enabledModels ?? t.models,
    connectedAt: new Date().toISOString(),
  }));
}

describe("classifier vision", () => {
  it("sets requiresVision when user attaches images without generation keywords", () => {
    const result = classifyIntent("What is in this screenshot?", { hasUserImages: true });
    expect(result.requiresVision).toBe(true);
    expect(result.intent).not.toBe("image");
  });

  it("does not set requiresVision for image generation requests", () => {
    const result = classifyIntent("Draw a cat in watercolor style", { hasUserImages: false });
    expect(result.requiresVision).toBe(false);
    expect(result.intent).toBe("image");
  });

  it("classifies make me an image as image generation", () => {
    const result = classifyIntent("make me an image of a sunset", { hasUserImages: false });
    expect(result.intent).toBe("image");
    expect(result.requiresVision).toBe(false);
  });
});

describe("router", () => {
  const connected = mockConnected([
    { toolId: "openai", models: ["gpt-4o", "gpt-4o-mini"] },
    { toolId: "gemini", models: ["gemini-2.0-flash", "gemini-1.5-pro"] },
    { toolId: "groq", models: ["llama-3.3-70b"] },
  ]);

  it("picks cheapest capable model in fast mode", () => {
    const classification = classifyIntent("Hello there");
    const routing = routeToModel(classification, connected, classification.estimatedTokens, "fast");
    expect(["openai", "gemini", "groq"]).toContain(routing.selectedTool);
    expect(routing.thinkingLevel).toBe("fast");
  });

  it("picks higher-tier model in deep mode for reasoning", () => {
    const classification = classifyIntent("Analyze the logical fallacies in this argument and prove why");
    const fast = routeToModel(classification, connected, classification.estimatedTokens, "fast");
    const deep = routeToModel(classification, connected, classification.estimatedTokens, "deep");
    expect(deep.selectedModel).not.toBe(fast.selectedModel);
    expect(deep.thinkingLevel).toBe("deep");
  });

  it("routes vision tasks to vision-capable connected models only", () => {
    const classification = classifyIntent("Describe this image", { hasUserImages: true });
    expect(classification.requiresVision).toBe(true);
    const routing = routeToModel(classification, connected, classification.estimatedTokens, "balanced");
    expect(["openai", "gemini"]).toContain(routing.selectedTool);
    expect(routing.reasoning).toContain("Vision");
  });

  it("routes any connected enabled model even when absent from intent matrix", () => {
    const classification = classifyIntent("Search for latest AI news");
    const groqOnly = mockConnected([{ toolId: "groq", models: ["llama-3.3-70b"] }]);
    const routing = routeToModel(classification, groqOnly, classification.estimatedTokens, "balanced");
    expect(routing.selectedTool).toBe("groq");
    expect(routing.selectedModel).toBe("llama-3.3-70b");
  });

  it("routes a non-default model when it is the only enabled model", () => {
    const classification = classifyIntent("Hello there");
    const custom = mockConnected([
      {
        toolId: "openai",
        models: ["gpt-4o", "gpt-4o-mini", "gpt-4.1-mini"],
        enabledModels: ["gpt-4.1-mini"],
      },
    ]);
    const routing = routeToModel(classification, custom, classification.estimatedTokens, "balanced");
    expect(routing.selectedModel).toBe("gpt-4.1-mini");
  });

  it("populates alternatives from connected tools", () => {
    const classification = classifyIntent("Write an email to my team");
    const routing = routeToModel(classification, connected, classification.estimatedTokens, "balanced");
    expect(routing.alternatives.length).toBeGreaterThan(0);
    for (const alt of routing.alternatives) {
      expect(connected.some((c) => c.toolId === alt.tool)).toBe(true);
    }
  });

  it("excludes disabled models from routing", () => {
    const classification = classifyIntent("Hello there");
    const limited = mockConnected([
      {
        toolId: "openai",
        models: ["gpt-4o", "gpt-4o-mini"],
        enabledModels: ["gpt-4o-mini"],
      },
    ]);
    const routing = routeToModel(classification, limited, classification.estimatedTokens, "balanced");
    expect(routing.selectedModel).toBe("gpt-4o-mini");
  });

  it("routes image requests to OpenAI when DALL-E is enabled", () => {
    const classification = classifyIntent("make me an image of a mountain");
    const withDalle = mockConnected([
      {
        toolId: "openai",
        models: ["gpt-4o", "dall-e-3"],
        enabledModels: ["dall-e-3", "gpt-4o"],
      },
      {
        toolId: "anthropic",
        models: ["claude-sonnet-4-5"],
      },
    ]);
    const routing = routeToModel(classification, withDalle, classification.estimatedTokens, "balanced");
    expect(routing.selectedTool).toBe("openai");
    expect(routing.selectedModel).toBe("dall-e-3");
  });
});
