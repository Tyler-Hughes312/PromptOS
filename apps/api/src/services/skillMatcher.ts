import type { Skill } from "@promptos/shared";

export interface MatchedSkill {
  skill: Skill;
  score: number;
}

const MAX_MATCHED_SKILLS = 3;
const MIN_MATCH_SCORE = 0.35;

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length > 2);
}

function scoreSkill(prompt: string, skill: Skill): number {
  const lower = prompt.toLowerCase();
  let score = 0;

  for (const trigger of skill.triggers) {
    const t = trigger.toLowerCase();
    if (lower.includes(t)) score += 1.2;
  }

  const promptTokens = new Set(tokenize(prompt));
  const descTokens = tokenize(skill.description);
  const nameTokens = tokenize(skill.name.replace(/-/g, " "));

  for (const token of descTokens) {
    if (promptTokens.has(token)) score += 0.4;
  }
  for (const token of nameTokens) {
    if (promptTokens.has(token)) score += 0.6;
  }

  return score;
}

export function matchSkills(prompt: string, skills: Skill[]): MatchedSkill[] {
  const enabled = skills.filter((s) => s.isEnabled);
  if (enabled.length === 0) return [];

  const scored = enabled
    .map((skill) => ({ skill, score: scoreSkill(prompt, skill) }))
    .filter((m) => m.score >= MIN_MATCH_SCORE)
    .sort((a, b) => b.score - a.score)
    .slice(0, MAX_MATCHED_SKILLS);

  return scored;
}

export function formatSkillsForPrompt(matched: MatchedSkill[]): string {
  if (matched.length === 0) return "";

  const blocks = matched.map(
    ({ skill }) => `### Skill: ${skill.name}\n${skill.description}\n\n${skill.content}`,
  );

  return `\n\n## Active Skills\nFollow these user-defined skills when relevant:\n\n${blocks.join("\n\n---\n\n")}`;
}
