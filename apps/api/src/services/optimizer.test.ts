import { describe, expect, it } from "vitest";
import {
  optimizePrompt,
  RESPONSE_FORMAT_INSTRUCTION,
  RESPONSE_FORMAT_INSTRUCTION_FAST,
} from "./optimizer.js";

describe("optimizer", () => {
  it("appends full markdown format instruction for conversation intent", () => {
    const result = optimizePrompt("hello", "conversation");
    expect(result.systemPrompt).toContain(RESPONSE_FORMAT_INSTRUCTION);
  });

  it("appends shortened format instruction for fast intent", () => {
    const result = optimizePrompt("hello", "fast");
    expect(result.systemPrompt).toContain(RESPONSE_FORMAT_INSTRUCTION_FAST);
    expect(result.systemPrompt).not.toContain(RESPONSE_FORMAT_INSTRUCTION);
  });

  it("appends format instruction before skill context", () => {
    const result = optimizePrompt("hello", "writing", undefined, "\n\nSkill: always use metric units.");
    const formatIndex = result.systemPrompt.indexOf(RESPONSE_FORMAT_INSTRUCTION);
    const skillIndex = result.systemPrompt.indexOf("Skill: always use metric units.");
    expect(formatIndex).toBeGreaterThan(-1);
    expect(skillIndex).toBeGreaterThan(formatIndex);
  });

  it("includes short conversation history in summary", () => {
    const result = optimizePrompt("follow up", "conversation", [
      { role: "user", content: "Hello" },
      { role: "assistant", content: "Hi there" },
    ]);
    expect(result.historySummary).toContain("user: Hello");
    expect(result.historySummary).toContain("assistant: Hi there");
    expect(result.userPrompt).toBe("follow up");
  });
});
