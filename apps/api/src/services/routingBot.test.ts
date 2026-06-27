import { describe, expect, it } from "vitest";
import {
  inferActionFromClassification,
  keywordFallback,
  parseRoutingDecision,
} from "./routingBot.js";

describe("routingBot", () => {
  it("parses valid routing JSON", () => {
    const raw = `{"intent":"conversation","action":"image_analyze","selectedTool":"openai","selectedModel":"gpt-4o-mini","reasoning":"Follow-up about prior image","wantsImageGeneration":false,"requiresVision":true}`;
    const decision = parseRoutingDecision(raw);
    expect(decision?.action).toBe("image_analyze");
    expect(decision?.wantsImageGeneration).toBe(false);
  });

  it("keyword fallback avoids image generation on follow-up", () => {
    const result = keywordFallback({
      prompt: "Tell me about the picture you made",
      conversationHistory: [
        { role: "user", content: "Draw a cat" },
        { role: "assistant", content: "[Assistant generated an image]" },
      ],
      connected: [],
      thinkingLevel: "balanced",
      hasUserImages: false,
    });
    expect(result.classification.wantsImageGeneration).toBe(false);
    expect(result.classification.requiresVision).toBe(true);
    expect(inferActionFromClassification(result.classification, result.docType)).toBe("image_analyze");
  });
});
