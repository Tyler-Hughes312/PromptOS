import type { AgentConfirmPayload, AgentPlan, AgentStep, ToolId } from "@promptos/shared";
import { extractUrl } from "./browserStealth.js";
import {
  executeBrowserAction,
  getOrCreateSession,
  readPageContext,
  type BrowserAction,
} from "./browserAgent.js";
import { buildObserveContext, observePageAndDecide } from "./pageObserver.js";
import { synthesizeAgentAnswer, webSearch } from "./webSearchTool.js";
import { saveAgentSession, getAgentSession } from "../firestore.js";

export interface StepUpdate {
  stepId: string;
  status: AgentStep["status"];
  result?: string;
  screenshot?: string;
}

export interface ExecutePlanResult {
  paused?: boolean;
  confirmPayload?: AgentConfirmPayload;
  finalAnswer?: string;
}

interface ExecutionState {
  uid: string;
  sessionId: string;
  plan: AgentPlan;
  approvedStepIds: string[];
  stepIndex: number;
  stepResults: Array<{ stepId: string; action: string; result: string }>;
  toolId: ToolId;
  model: string;
  screenshots: string[];
}

const executionState = new Map<string, ExecutionState>();

const BROWSER_ACTIONS = new Set<AgentStep["action"]>([
  "browse",
  "navigate",
  "extract",
  "click",
  "fill_form",
  "summarize",
]);

const MICRO_LOOP_MAX = 8;

export function buildBrowserAction(step: AgentStep, goal: string): BrowserAction {
  switch (step.action) {
    case "navigate": {
      const url = extractUrl(step.description);
      if (url) return { type: "navigate", params: { url } };
      return { type: "search", params: { query: step.description || goal } };
    }
    case "browse": {
      const url = extractUrl(step.description);
      if (url) return { type: "navigate", params: { url } };
      return { type: "search", params: { query: step.description || goal } };
    }
    case "extract":
    case "summarize":
      return { type: "extract", params: {} };
    case "click":
      return { type: "click", params: { selector: step.description } };
    case "fill_form": {
      const firstField = step.metadata?.fields?.[0];
      if (firstField) {
        return {
          type: "type_in",
          params: { selector: firstField.selector, value: firstField.value },
        };
      }
      return { type: "fill", params: { selector: "input", value: step.description } };
    }
    default:
      return { type: "screenshot", params: {} };
  }
}

export async function executeAgentPlan(
  uid: string,
  sessionId: string,
  plan: AgentPlan,
  approvedStepIds: string[],
  onUpdate: (update: StepUpdate) => void,
  model = "claude-sonnet-4-5",
): Promise<ExecutePlanResult> {
  const toolId = plan.steps[0]?.tool ?? "anthropic";

  const state: ExecutionState = {
    uid,
    sessionId,
    plan,
    approvedStepIds,
    stepIndex: 0,
    stepResults: [],
    toolId,
    model,
    screenshots: [],
  };
  executionState.set(sessionId, state);

  await saveAgentSession(uid, sessionId, {
    goal: plan.goal,
    plan,
    status: "running",
    startedAt: new Date().toISOString(),
    screenshots: [],
    stepUpdates: [],
  });

  return runStepsFrom(state, onUpdate);
}

export async function resumeAfterConfirmation(
  uid: string,
  sessionId: string,
  stepId: string,
  approved: boolean,
  onUpdate: (update: StepUpdate) => void,
): Promise<ExecutePlanResult> {
  const state = executionState.get(sessionId);
  if (!state || state.uid !== uid) {
    const session = await getAgentSession(uid, sessionId);
    if (!session?.plan) throw new Error("Execution state not found");
    throw new Error("Execution state expired — restart the mission");
  }

  const step = state.plan.steps[state.stepIndex];
  if (!step || step.stepId !== stepId) {
    throw new Error("Confirmation step mismatch");
  }

  if (!approved) {
    onUpdate({ stepId, status: "skipped", result: "User declined confirmation" });
    state.stepIndex += 1;
    return runStepsFrom(state, onUpdate);
  }

  const page = await getOrCreateSession(sessionId);
  const decision = await observePageAndDecide(
    uid,
    state.toolId,
    state.model,
    await buildObserveContext(page, state.plan.goal, `Confirm: ${step.description}`, false),
  );

  if (decision.action === "click" && decision.selector) {
    const result = await executeBrowserAction(sessionId, {
      type: "click",
      params: { selector: decision.selector },
    });
    if (result.screenshot) state.screenshots.push(result.screenshot);
    onUpdate({
      stepId,
      status: result.success ? "completed" : "failed",
      result: result.data ?? result.error,
      screenshot: result.screenshot,
    });
    if (result.data) {
      state.stepResults.push({ stepId, action: step.action, result: result.data });
    }
  } else {
    onUpdate({ stepId, status: "completed", result: "Confirmed by user" });
  }

  state.stepIndex += 1;
  await saveAgentSession(uid, sessionId, { status: "running" });
  return runStepsFrom(state, onUpdate);
}

async function runStepsFrom(
  state: ExecutionState,
  onUpdate: (update: StepUpdate) => void,
): Promise<ExecutePlanResult> {
  const { uid, sessionId, plan, approvedStepIds } = state;

  for (let i = state.stepIndex; i < plan.steps.length; i++) {
    state.stepIndex = i;
    const step = plan.steps[i]!;

    if (!approvedStepIds.includes(step.stepId)) {
      onUpdate({ stepId: step.stepId, status: "skipped" });
      continue;
    }

    onUpdate({ stepId: step.stepId, status: "running" });

    try {
      if (step.action === "search") {
        const query = step.metadata?.searchQuery ?? step.description;
        const searchResult = await webSearch(uid, query, sessionId);
        const resultText = searchResult.sources.length
          ? `${searchResult.answer}\n\nSources:\n${searchResult.sources.join("\n")}`
          : searchResult.answer;
        state.stepResults.push({ stepId: step.stepId, action: step.action, result: resultText });
        onUpdate({ stepId: step.stepId, status: "completed", result: resultText });
        continue;
      }

      if (BROWSER_ACTIONS.has(step.action)) {
        if (step.requiresConfirmation) {
          const prep = await runBrowserMicroLoop(state, step, onUpdate, true);
          if (prep.blocked) {
            onUpdate({ stepId: step.stepId, status: "failed", result: prep.result, screenshot: prep.screenshot });
            continue;
          }

          const confirmPayload: AgentConfirmPayload = {
            taskId: sessionId,
            stepId: step.stepId,
            summary: prep.result ?? "Ready for your confirmation before submitting.",
            screenshot: prep.screenshot,
          };

          await saveAgentSession(uid, sessionId, {
            status: "awaiting_confirmation",
            pendingConfirmation: { stepId: step.stepId, stepIndex: i },
          });

          return { paused: true, confirmPayload };
        }

        const loopResult = await runBrowserMicroLoop(state, step, onUpdate, false);
        onUpdate({
          stepId: step.stepId,
          status: loopResult.success ? "completed" : "failed",
          result: loopResult.result,
          screenshot: loopResult.screenshot,
        });
        if (loopResult.result) {
          state.stepResults.push({ stepId: step.stepId, action: step.action, result: loopResult.result });
        }
        continue;
      }

      onUpdate({
        stepId: step.stepId,
        status: "completed",
        result: `Executed ${step.action}: ${step.description}`,
      });
    } catch (err) {
      onUpdate({
        stepId: step.stepId,
        status: "failed",
        result: err instanceof Error ? err.message : String(err),
      });
    }
  }

  const finalAnswer = await synthesizeAgentAnswer(
    uid,
    plan.goal,
    state.stepResults,
    state.toolId,
    state.model,
  );

  await saveAgentSession(uid, sessionId, {
    status: "completed",
    completedAt: new Date().toISOString(),
    screenshots: state.screenshots,
    finalAnswer,
  });

  executionState.delete(sessionId);
  return { finalAnswer };
}

async function runBrowserMicroLoop(
  state: ExecutionState,
  step: AgentStep,
  _onUpdate: (update: StepUpdate) => void,
  stopBeforeSubmit: boolean,
): Promise<{ success: boolean; result?: string; screenshot?: string; blocked?: boolean }> {
  const { uid, sessionId, plan, toolId, model } = state;

  if (step.metadata?.fields?.length) {
    for (const field of step.metadata.fields) {
      const fillResult = await executeBrowserAction(sessionId, {
        type: "type_in",
        params: { selector: field.selector, value: field.value },
      });
      if (fillResult.screenshot) state.screenshots.push(fillResult.screenshot);
    }
  } else if (step.action === "navigate" || step.action === "browse") {
    const initial = buildBrowserAction(step, plan.goal);
    const navResult = await executeBrowserAction(sessionId, initial);
    if (navResult.screenshot) state.screenshots.push(navResult.screenshot);
    if (navResult.blocked) {
      return { success: false, result: navResult.error, screenshot: navResult.screenshot, blocked: true };
    }
  } else if (step.action === "extract" || step.action === "summarize") {
    const extractResult = await executeBrowserAction(sessionId, { type: "extract", params: {} });
    if (extractResult.screenshot) state.screenshots.push(extractResult.screenshot);
    return { success: extractResult.success, result: extractResult.data ?? extractResult.error, screenshot: extractResult.screenshot };
  }

  const page = await getOrCreateSession(sessionId);

  for (let iter = 0; iter < MICRO_LOOP_MAX; iter++) {
    const context = await buildObserveContext(page, plan.goal, step.description, stopBeforeSubmit);
    const block = context.pageText && detectBotBlockInText(context.pageText);
    if (block) {
      return { success: false, result: block, blocked: true };
    }

    const decision = await observePageAndDecide(uid, toolId, model, context);

    if (decision.action === "done") {
      const { text, screenshot } = await readPageContextSafe(page);
      if (screenshot) state.screenshots.push(screenshot);
      return { success: true, result: text.slice(0, 2000), screenshot };
    }

    if (decision.action === "blocked") {
      return {
        success: false,
        result: decision.reasoning || "Page blocked automated browsing",
        blocked: true,
      };
    }

    const browserAction = observerToBrowserAction(decision);
    if (!browserAction) continue;

    const result = await executeBrowserAction(sessionId, browserAction);
    if (result.screenshot) state.screenshots.push(result.screenshot);

    if (result.blocked) {
      return { success: false, result: result.error, screenshot: result.screenshot, blocked: true };
    }

    if (!result.success && iter === MICRO_LOOP_MAX - 1) {
      return { success: false, result: result.error ?? "Browser action failed", screenshot: result.screenshot };
    }
  }

  const { text, screenshot } = await readPageContextSafe(page);
  if (screenshot) state.screenshots.push(screenshot);
  return { success: true, result: text.slice(0, 2000), screenshot };
}

function observerToBrowserAction(decision: { action: string; selector?: string; value?: string }): BrowserAction | null {
  switch (decision.action) {
    case "click":
      return decision.selector ? { type: "click", params: { selector: decision.selector } } : null;
    case "type":
      return decision.selector
        ? { type: "type_in", params: { selector: decision.selector, value: decision.value ?? "" } }
        : null;
    case "select":
      return decision.selector
        ? { type: "select", params: { selector: decision.selector, value: decision.value ?? "" } }
        : null;
    case "scroll":
      return { type: "scroll", params: { direction: "down" } };
    case "wait":
      return { type: "wait_for", params: { selector: decision.selector ?? "" } };
    default:
      return null;
  }
}

function detectBotBlockInText(text: string): string | null {
  const lower = text.toLowerCase();
  if (["captcha", "not a robot", "unusual traffic", "verify you are human"].some((p) => lower.includes(p))) {
    return "This site blocked automated browsing (CAPTCHA or bot check). Try chat search or complete manually.";
  }
  return null;
}

async function readPageContextSafe(page: Awaited<ReturnType<typeof getOrCreateSession>>) {
  return readPageContext(page);
}
