import { describe, expect, it } from "vitest";
import { classifyIntent } from "./classifier.js";

describe("classifier", () => {
  it("classifies coding intent", () => {
    const result = classifyIntent("Write a TypeScript function to sort an array");
    expect(result.intent).toBe("coding");
    expect(result.confidence).toBeGreaterThan(0);
  });

  it("classifies search intent", () => {
    const result = classifyIntent("Search for the latest news about AI today");
    expect(result.intent).toBe("search");
    expect(result.requiresBrowsing).toBe(true);
  });

  it("classifies agent intent", () => {
    const result = classifyIntent("Go to amazon.com and find the best iPhone deal");
    expect(result.isAgentTask).toBe(true);
    expect(result.intent).toBe("agent");
  });

  it("defaults to conversation for generic prompts", () => {
    const result = classifyIntent("Hello, how are you?");
    expect(["conversation", "fast"]).toContain(result.intent);
    expect(result.requiresVision).toBe(false);
    expect(result.wantsImageGeneration).toBe(false);
  });

  it("does not treat image follow-up as generation", () => {
    const result = classifyIntent("What colors are in that image?", {
      conversationHistory: [
        { role: "user", content: "Draw a sunset" },
        { role: "assistant", content: "Here's your image\n[Assistant generated an image]" },
      ],
    });
    expect(result.wantsImageGeneration).toBe(false);
    expect(result.requiresVision).toBe(true);
    expect(result.intent).not.toBe("image");
  });

  it("classifies booking as agent not info search", () => {
    const result = classifyIntent("Find restaurants near me and book a table for 2 tonight");
    expect(result.isAgentTask).toBe(true);
    expect(result.intent).toBe("agent");
  });

  it("keeps pure info search on search intent", () => {
    const result = classifyIntent("Search for the latest news about AI today");
    expect(result.intent).toBe("search");
    expect(result.isAgentTask).toBe(false);
  });

  it("detects explicit image generation", () => {
    const result = classifyIntent("Create an image of a palm tree");
    expect(result.wantsImageGeneration).toBe(true);
    expect(result.intent).toBe("image");
  });
});
