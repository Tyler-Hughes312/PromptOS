import type { Intent, Message } from "@promptos/shared";
import { compressPrompt } from "../utils/promptCompressor.js";
import { countTokens } from "../utils/tokenCounter.js";

export const RESPONSE_FORMAT_INSTRUCTION =
  "Format responses in Markdown. Use blank lines between paragraphs. Use bullet or numbered lists for steps. Use GFM pipe tables for tabular data. Use fenced code blocks for code. Keep answers scannable.";

export const RESPONSE_FORMAT_INSTRUCTION_FAST =
  "Use short Markdown paragraphs separated by blank lines.";

const SYSTEM_PROMPTS: Partial<Record<Intent, string>> = {
  writing: "You are a skilled writer. Be concise, clear, and match the requested tone.",
  coding: "You are an expert programmer. Provide clean, working code with brief explanations.",
  reasoning: "Think step-by-step. Show your reasoning clearly before giving the final answer.",
  search: "Provide accurate, well-sourced information. Cite sources when possible.",
  conversation: "Be helpful, friendly, and concise.",
  fast: "Answer briefly and directly.",
  agent: "You are planning actions for an autonomous agent. Be precise and actionable.",
};

export interface OptimizedPrompt {
  systemPrompt: string;
  userPrompt: string;
  inputTokens: number;
  historySummary?: string;
}

export function optimizePrompt(
  prompt: string,
  intent: Intent,
  conversationHistory?: Message[],
  skillContext?: string,
  userSystemInstructions?: string,
): OptimizedPrompt {
  const compressed = compressPrompt(prompt);
  let systemPrompt = SYSTEM_PROMPTS[intent] ?? SYSTEM_PROMPTS.conversation!;
  const formatInstruction =
    intent === "fast" ? RESPONSE_FORMAT_INSTRUCTION_FAST : RESPONSE_FORMAT_INSTRUCTION;
  systemPrompt = `${systemPrompt} ${formatInstruction}`;
  if (userSystemInstructions?.trim()) {
    systemPrompt = `${userSystemInstructions.trim()}\n\n${systemPrompt}`;
  }
  if (skillContext) {
    systemPrompt += skillContext;
  }

  let historySummary: string | undefined;

  if (conversationHistory && conversationHistory.length > 0) {
    const recent = conversationHistory.slice(-10);
    const fullText = recent.map((m) => `${m.role}: ${m.content}`).join("\n");
    const historyTokens = countTokens(fullText);

    if (historyTokens > 4000) {
      const keepFull = recent.slice(-6);
      const truncateOlder = recent.slice(0, -6);
      const parts = [
        ...truncateOlder.map((m) => `${m.role}: ${m.content.slice(0, 200)}`),
        ...keepFull.map((m) => `${m.role}: ${m.content}`),
      ];
      historySummary = parts.join("\n");
    } else {
      historySummary = fullText;
    }
  }

  const userPrompt = compressed;

  return {
    systemPrompt,
    userPrompt,
    inputTokens: countTokens(systemPrompt + (historySummary ? `${historySummary}\n${userPrompt}` : userPrompt)),
    historySummary,
  };
}
