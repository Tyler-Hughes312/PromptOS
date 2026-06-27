import { describe, expect, it } from "vitest";
import { detectSkillCreationIntent, isExplicitSkillCreationRequest } from "./skillCreator.js";

describe("skillCreator", () => {
  it("detects explicit skill save requests", () => {
    expect(detectSkillCreationIntent("Save this as a skill for future emails")).toBe(true);
    expect(detectSkillCreationIntent("Create a skill that always uses bullet points")).toBe(true);
  });

  it("detects standing preference instructions", () => {
    expect(detectSkillCreationIntent("From now on always respond in JSON")).toBe(true);
    expect(detectSkillCreationIntent("Remember to always use metric units")).toBe(true);
  });

  it("detects explicit skill phrasing", () => {
    expect(isExplicitSkillCreationRequest("Create a skill that always uses bullet points")).toBe(true);
    expect(isExplicitSkillCreationRequest("Build a skill for formal emails")).toBe(true);
    expect(isExplicitSkillCreationRequest("What is the capital of France?")).toBe(false);
  });

  it("ignores normal prompts", () => {
    expect(detectSkillCreationIntent("What is the capital of France?")).toBe(false);
  });
});
