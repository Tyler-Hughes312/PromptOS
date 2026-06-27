import type { Page } from "puppeteer";
import type { ToolId } from "@promptos/shared";
import { completeOnce } from "../executor.js";
import { getApiKey } from "../firestore.js";
import type { InteractiveElement } from "./browserAgent.js";
import { getInteractiveElements, readPageContext } from "./browserAgent.js";

export type ObserverAction =
  | "click"
  | "type"
  | "select"
  | "scroll"
  | "wait"
  | "done"
  | "blocked";

export interface ObserverDecision {
  action: ObserverAction;
  selector?: string;
  value?: string;
  reasoning: string;
}

export interface ObserveContext {
  goal: string;
  stepDescription: string;
  pageUrl: string;
  pageText: string;
  interactives: InteractiveElement[];
  stopBeforeSubmit?: boolean;
}

export function parseObserverDecision(raw: string): ObserverDecision | null {
  try {
    const jsonMatch = raw.match(/\{[\s\S]*\}/);
    if (!jsonMatch) return null;
    const parsed = JSON.parse(jsonMatch[0]) as ObserverDecision;
    if (!parsed.action || !parsed.reasoning) return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function observePageAndDecide(
  uid: string,
  toolId: ToolId,
  model: string,
  context: ObserveContext,
): Promise<ObserverDecision> {
  const apiKey = await getApiKey(uid, toolId);
  if (!apiKey) {
    return { action: "done", reasoning: "No API key for page observation" };
  }

  const interactiveList = context.interactives
    .slice(0, 40)
    .map((el, i) => `${i + 1}. [${el.tag}] selector="${el.selector}" label="${el.label}" type=${el.type ?? "text"}`)
    .join("\n");

  const stopHint = context.stopBeforeSubmit
    ? "\nIMPORTANT: Stop BEFORE clicking submit/book/confirm/pay buttons. Return action:done when the form is filled and ready for user confirmation."
    : "";

  const systemPrompt = `You are a browser automation agent. Given a page state, return the next action as JSON only:
{"action":"click|type|select|scroll|wait|done|blocked","selector":"css selector","value":"text for type/select","reasoning":"brief"}
Use selectors from the interactive list. Prefer id, name, aria-label, or unique attributes.${stopHint}`;

  const userPrompt = `Goal: ${context.goal}
Step: ${context.stepDescription}
URL: ${context.pageUrl}
Page text (truncated):
${context.pageText.slice(0, 2500)}

Interactive elements:
${interactiveList || "(none found)"}

What is the next action?`;

  const raw = await completeOnce(toolId, model, apiKey, systemPrompt, userPrompt);
  return parseObserverDecision(raw) ?? { action: "done", reasoning: "Could not parse observer response" };
}

export async function buildObserveContext(
  page: Page,
  goal: string,
  stepDescription: string,
  stopBeforeSubmit?: boolean,
): Promise<ObserveContext> {
  const pageUrl = page.url();
  const { text } = await readPageContext(page);
  const interactives = await getInteractiveElements(page);
  return { goal, stepDescription, pageUrl, pageText: text, interactives, stopBeforeSubmit };
}
