import type { ClassificationResult, Intent, Message } from "@promptos/shared";
import { countTokens } from "../utils/tokenCounter.js";
import { classifyFollowUpContext, isImageFollowUpPrompt } from "./imageFollowup.js";

interface IntentPattern {
  intent: Intent;
  keywords: string[];
  weight: number;
}

const PATTERNS: IntentPattern[] = [
  { intent: "coding", keywords: ["code", "function", "bug", "debug", "typescript", "python", "api", "script", "program", "implement", "refactor", "compile", "syntax", "algorithm"], weight: 1.2 },
  { intent: "writing", keywords: ["write", "email", "essay", "summary", "summarize", "draft", "edit", "proofread", "letter", "article", "blog", "copy", "rewrite"], weight: 1.0 },
  { intent: "reasoning", keywords: ["analyze", "logic", "math", "calculate", "plan", "strategy", "compare", "evaluate", "think", "reason", "solve", "proof"], weight: 1.1 },
  { intent: "search", keywords: ["search", "find", "research", "latest", "current", "news", "today", "look up", "what is happening", "recent"], weight: 1.3 },
  { intent: "image", keywords: ["image", "picture", "photo", "draw", "illustrate", "generate art", "visual", "dalle", "midjourney", "nano banana", "nanobanana", "create an image", "make a picture", "generate image"], weight: 1.4 },
  { intent: "audio", keywords: ["music", "audio", "sound", "voice", "song", "podcast", "tts"], weight: 1.0 },
  { intent: "video", keywords: ["video", "animation", "clip", "film", "movie"], weight: 1.0 },
  { intent: "agent", keywords: ["do this for me", "go to", "fill out", "book", "navigate", "click", "submit form", "browse to", "open website", "automate"], weight: 1.5 },
  { intent: "fast", keywords: ["quick", "fast", "simple", "what is", "define", "translate one word"], weight: 0.8 },
];

const BROWSING_SIGNALS = ["latest", "today", "current", "search for", "look up", "recent news", "right now"];
const AGENT_SIGNALS = ["do this for me", "go to", "fill out", "book", "navigate", "click", "submit", "automate", "browse to"];
const IMAGE_GENERATION_SIGNALS = [
  "draw",
  "illustrate",
  "generate art",
  "create an image",
  "make a picture",
  "generate image",
  "dalle",
  "midjourney",
  "nano banana",
  "nanobanana",
];

export interface ClassifyOptions {
  hasUserImages?: boolean;
  conversationHistory?: Message[];
}

function isImageGenerationRequest(prompt: string): boolean {
  const lower = prompt.toLowerCase();
  if (IMAGE_GENERATION_SIGNALS.some((s) => lower.includes(s))) return true;

  const hasCreateVerb = /\b(make|create|generate|draw|design|produce|render)\b/.test(lower);
  const hasImageNoun =
    /\b(image|picture|photo|illustration|artwork|logo|icon|poster|wallpaper|avatar|graphic)\b/.test(
      lower,
    );
  return hasCreateVerb && hasImageNoun;
}

export function classifyIntent(prompt: string, options: ClassifyOptions = {}): ClassificationResult {
  const lower = prompt.toLowerCase();
  const scores = new Map<Intent, number>();

  for (const pattern of PATTERNS) {
    let score = 0;
    for (const kw of pattern.keywords) {
      if (lower.includes(kw)) score += pattern.weight;
    }
    if (score > 0) scores.set(pattern.intent, score);
  }

  if (scores.size === 0) {
    scores.set("conversation", 1);
  }

  let bestIntent: Intent = "conversation";
  let bestScore = 0;
  for (const [intent, score] of scores) {
    if (score > bestScore) {
      bestScore = score;
      bestIntent = intent;
    }
  }

  const totalScore = Array.from(scores.values()).reduce((a, b) => a + b, 0);
  const confidence = Math.min(0.95, bestScore / Math.max(totalScore, 1));

  const tokens = countTokens(prompt);
  const requiresBrowsing = BROWSING_SIGNALS.some((s) => lower.includes(s));
  const isAgentTask = AGENT_SIGNALS.some((s) => lower.includes(s)) || bestIntent === "agent";
  const requiresLongContext = tokens > 500;

  const hasUserImages = options.hasUserImages === true;
  const wantsImageGeneration = isImageGenerationRequest(prompt);
  let requiresVision = hasUserImages && !wantsImageGeneration;

  const { isFollowUp, recentImageInHistory } = classifyFollowUpContext(
    prompt,
    options.conversationHistory,
  );
  if (isFollowUp || (isImageFollowUpPrompt(prompt) && recentImageInHistory)) {
    bestIntent = "conversation";
    requiresVision = true;
  }

  if (requiresVision && bestIntent === "image") {
    bestIntent = "conversation";
  }

  if (bestIntent === "image" && !wantsImageGeneration) {
    bestIntent = "conversation";
  }

  let complexity: "low" | "medium" | "high" = "low";
  if (tokens > 200 || bestIntent === "reasoning" || bestIntent === "agent") complexity = "medium";
  if (tokens > 800 || bestIntent === "agent" || (bestIntent === "coding" && tokens > 400)) complexity = "high";

  if (isAgentTask) bestIntent = "agent";

  if (wantsImageGeneration && !requiresVision && !isFollowUp) {
    bestIntent = "image";
  }

  return {
    intent: bestIntent,
    confidence,
    complexity,
    estimatedTokens: tokens,
    requiresBrowsing,
    requiresLongContext,
    requiresVision,
    isAgentTask,
    wantsImageGeneration: wantsImageGeneration && !isFollowUp,
  };
}
