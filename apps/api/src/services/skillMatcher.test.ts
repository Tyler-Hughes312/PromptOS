import { describe, expect, it } from "vitest";
import type { Skill } from "@promptos/shared";
import { formatSkillsForPrompt, matchSkills } from "./skillMatcher.js";

const baseSkill = (overrides: Partial<Skill>): Skill => ({
  id: "1",
  name: "formal-tone",
  description: "Use formal professional tone in all writing",
  content: "Always write in formal, professional language.",
  source: "user",
  isEnabled: true,
  triggers: ["formal", "professional", "business email"],
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
  ...overrides,
});

describe("skillMatcher", () => {
  it("matches skills by trigger keywords", () => {
    const skills = [baseSkill({})];
    const matched = matchSkills("Write a formal business email to my client", skills);
    expect(matched.length).toBeGreaterThan(0);
    expect(matched[0]!.skill.name).toBe("formal-tone");
  });

  it("ignores disabled skills", () => {
    const skills = [baseSkill({ isEnabled: false })];
    const matched = matchSkills("Write a formal business email", skills);
    expect(matched).toHaveLength(0);
  });

  it("returns empty for unrelated prompts", () => {
    const skills = [baseSkill({})];
    const matched = matchSkills("What is the weather today?", skills);
    expect(matched).toHaveLength(0);
  });

  it("formats matched skills for system prompt injection", () => {
    const matched = matchSkills("formal email please", [baseSkill({})]);
    const formatted = formatSkillsForPrompt(matched);
    expect(formatted).toContain("Active Skills");
    expect(formatted).toContain("formal-tone");
  });
});
