import type { ToolId } from "@promptos/shared";
import { completeOnce } from "../executor.js";
import { getApiKey, getConnectedTools } from "../firestore.js";
import { executeBrowserAction } from "./browserAgent.js";

export interface WebSearchResult {
  answer: string;
  sources: string[];
  rawExcerpt?: string;
}

export async function webSearch(
  uid: string,
  query: string,
  sessionId?: string,
): Promise<WebSearchResult> {
  const connected = await getConnectedTools(uid);
  const hasPerplexity = connected.some((t) => t.toolId === "perplexity" && t.isActive);

  if (hasPerplexity) {
    const apiKey = await getApiKey(uid, "perplexity");
    if (apiKey) {
      try {
        const answer = await completeOnce(
          "perplexity",
          "sonar-pro",
          apiKey,
          "You are a web search assistant. Provide accurate, well-sourced answers. Include source URLs when available.",
          query,
        );
        const sources = extractSources(answer);
        return { answer: answer.trim(), sources };
      } catch {
        // fall through to browser fallback
      }
    }
  }

  if (sessionId) {
    const browserResult = await executeBrowserAction(sessionId, {
      type: "search",
      params: { query },
    });
    if (browserResult.success && browserResult.data) {
      return {
        answer: browserResult.data.slice(0, 3000),
        sources: [],
        rawExcerpt: browserResult.data,
      };
    }
    return {
      answer: browserResult.error ?? "Search failed",
      sources: [],
    };
  }

  return {
    answer: "Connect Perplexity or run a browser step to search the web.",
    sources: [],
  };
}

function extractSources(text: string): string[] {
  const urlPattern = /https?:\/\/[^\s)\]"']+/gi;
  const matches = text.match(urlPattern) ?? [];
  return [...new Set(matches)].slice(0, 8);
}

export async function synthesizeAgentAnswer(
  uid: string,
  goal: string,
  stepResults: Array<{ stepId: string; action: string; result: string }>,
  toolId: ToolId,
  model: string,
): Promise<string> {
  const apiKey = await getApiKey(uid, toolId);
  if (!apiKey) {
    const last = stepResults.at(-1);
    return last?.result ?? "Mission completed.";
  }

  const context = stepResults
    .map((s) => `Step ${s.stepId} (${s.action}): ${s.result.slice(0, 1500)}`)
    .join("\n\n");

  const systemPrompt =
    "You summarize agent mission results for the user. Be concise, actionable, and cite sources when present. If booking was paused for confirmation, explain what was prepared.";

  const userPrompt = `Goal: ${goal}\n\nStep results:\n${context}\n\nWrite a clear final answer for the user.`;

  try {
    return (await completeOnce(toolId, model, apiKey, systemPrompt, userPrompt)).trim();
  } catch {
    const last = stepResults.at(-1);
    return last?.result ?? "Mission completed.";
  }
}
