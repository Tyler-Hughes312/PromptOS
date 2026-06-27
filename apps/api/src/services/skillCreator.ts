import type { Skill, SkillSource, ToolId } from "@promptos/shared";
import { completeOnce } from "./executor.js";
import { createSkill } from "./firestore.js";

const SAVE_PATTERNS = [
  "save this as a skill",
  "create a skill",
  "make a skill",
  "add a skill",
  "build a skill",
  "generate a skill",
  "new skill",
  "turn this into a skill",
  "remember this",
  "remember to always",
  "from now on",
  "always respond",
  "always use",
  "never use",
  "my preference is",
  "my style is",
];

const EXPLICIT_SKILL_RE =
  /\b(create|make|add|save|build|generate|write)\b[\s\S]{0,40}\bskill\b|\bskill\b[\s\S]{0,40}\b(for me|that|to)\b/;

const SKILL_GEN_SYSTEM = `You create reusable agent skills for an AI assistant.
Output ONLY valid JSON with no markdown fences:
{"name":"kebab-case-name","description":"When to apply this skill (one sentence)","content":"Full markdown instructions for the agent","triggers":["keyword1","keyword2"]}

Rules:
- name: lowercase kebab-case, max 64 chars
- description: concise trigger description
- content: actionable instructions the agent should follow
- triggers: 2-8 keywords that should activate this skill`;

export function detectSkillCreationIntent(prompt: string): boolean {
  const lower = prompt.toLowerCase();
  return SAVE_PATTERNS.some((p) => lower.includes(p)) || EXPLICIT_SKILL_RE.test(lower);
}

/** User is primarily asking to create a skill (fast path — no full chat reply needed). */
export function isExplicitSkillCreationRequest(prompt: string): boolean {
  const lower = prompt.toLowerCase();
  if (EXPLICIT_SKILL_RE.test(lower)) return true;
  return (
    lower.includes("create a skill") ||
    lower.includes("make a skill") ||
    lower.includes("add a skill") ||
    lower.includes("build a skill") ||
    lower.includes("generate a skill") ||
    lower.includes("save this as a skill") ||
    lower.includes("new skill")
  );
}

export function skillSourceForPrompt(prompt: string): SkillSource {
  return isExplicitSkillCreationRequest(prompt) ? "user" : "bot";
}

interface GeneratedSkillPayload {
  name: string;
  description: string;
  content: string;
  triggers: string[];
}

function parseGeneratedSkill(raw: string): GeneratedSkillPayload | null {
  const trimmed = raw.trim();
  const jsonMatch = trimmed.match(/\{[\s\S]*\}/);
  if (!jsonMatch) return null;

  try {
    const parsed = JSON.parse(jsonMatch[0]) as GeneratedSkillPayload;
    if (!parsed.name || !parsed.description || !parsed.content) return null;
    return {
      name: parsed.name.toLowerCase().replace(/[^a-z0-9-]/g, "-").replace(/-+/g, "-").slice(0, 64),
      description: parsed.description.slice(0, 500),
      content: parsed.content.slice(0, 20000),
      triggers: Array.isArray(parsed.triggers)
        ? parsed.triggers.map((t) => String(t).toLowerCase().slice(0, 64)).slice(0, 20)
        : [],
    };
  } catch {
    return null;
  }
}

export async function generateAndSaveSkill(
  uid: string,
  prompt: string,
  response: string | undefined,
  toolId: ToolId,
  model: string,
  apiKey: string,
  source: SkillSource = "bot",
): Promise<Skill | null> {
  const userPrompt = response
    ? `User message:\n${prompt}\n\nAssistant response:\n${response.slice(0, 4000)}\n\nExtract a reusable skill from this exchange.`
    : `User message:\n${prompt}\n\nExtract a reusable skill from what the user wants remembered or automated.`;

  const raw = await completeOnce(toolId, model, apiKey, SKILL_GEN_SYSTEM, userPrompt);
  const payload = parseGeneratedSkill(raw);
  if (!payload) return null;

  return createSkill(uid, {
    name: payload.name,
    description: payload.description,
    content: payload.content,
    triggers: payload.triggers,
    source,
    isEnabled: true,
  });
}
