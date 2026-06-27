import type { AgentPlan, AgentStep, ToolId } from "@promptos/shared";
import { v4 as uuidv4 } from "uuid";
import { completeOnce } from "../executor.js";
import { getApiKey } from "../firestore.js";

const PLANNER_SYSTEM = `You are a task planner for an autonomous browser agent. Break the user's goal into concrete steps.

Return ONLY valid JSON:
{"steps":[{"stepId":"1","action":"ACTION","description":"...","tool":"TOOL","requiresConfirmation":false,"metadata":{}}]}

Available actions:
- search: web search via API (use for finding info, restaurants, availability)
- navigate: open a specific URL (put URL in description)
- browse: open URL or search if no URL given
- extract: read current page content
- fill_form: fill form fields (put field details in description; use metadata.fields when multiple fields)
- click: click a button or link (describe target in description)
- summarize: synthesize findings into an answer
- write, code: non-browser steps (avoid unless necessary)

Task recipes:
SEARCH: search → optional browse (follow a result URL) → summarize
BOOKING: search or navigate (OpenTable, Resy, restaurant site) → extract → fill_form → click (select time) → click (submit, requiresConfirmation:true)

Rules:
- Mark requiresConfirmation:true for submit, book, reserve, confirm, purchase, pay
- Never plan payment card entry
- Prefer OpenTable, Resy, Google Maps, or official restaurant booking pages
- For fill_form with multiple fields, include metadata: {"fields":[{"selector":"input[name=email]","value":"user@example.com","label":"Email"}]}
- Keep plans to 3-8 steps
- stepId must be unique strings ("1", "2", ...)`;

export async function createAgentPlan(
  uid: string,
  goal: string,
  toolId: ToolId,
  model: string,
): Promise<AgentPlan> {
  const apiKey = await getApiKey(uid, toolId);
  if (!apiKey) throw new Error("No API key for agent planning");

  const systemPrompt = PLANNER_SYSTEM.replace("TOOL", toolId);
  const raw = await completeOnce(toolId, model, apiKey, systemPrompt, goal);

  let steps: AgentStep[] = [];
  try {
    const jsonMatch = raw.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      const parsed = JSON.parse(jsonMatch[0]) as { steps: AgentStep[] };
      steps = parsed.steps.map((s, i) => ({
        ...s,
        stepId: s.stepId ?? String(i + 1),
        tool: s.tool ?? toolId,
        status: "pending" as const,
        requiresConfirmation: s.requiresConfirmation ?? isIrreversibleStep(s),
      }));
    }
  } catch {
    steps = [fallbackStep(goal, toolId)];
  }

  if (steps.length === 0) {
    steps = [fallbackStep(goal, toolId)];
  }

  return {
    taskId: uuidv4(),
    goal,
    steps,
  };
}

function isIrreversibleStep(step: AgentStep): boolean {
  const lower = step.description.toLowerCase();
  return ["submit", "book", "reserve", "confirm", "purchase", "pay", "complete booking"].some((s) =>
    lower.includes(s),
  );
}

function fallbackStep(goal: string, toolId: ToolId): AgentStep {
  const lower = goal.toLowerCase();
  const isBooking = ["book", "reservation", "reserve", "table"].some((s) => lower.includes(s));
  const isSearch = ["search", "find", "look up", "research"].some((s) => lower.includes(s));

  if (isSearch && !isBooking) {
    return {
      stepId: "1",
      action: "search",
      description: goal,
      tool: toolId,
      requiresConfirmation: false,
      status: "pending",
    };
  }

  return {
    stepId: "1",
    action: "browse",
    description: goal,
    tool: toolId,
    requiresConfirmation: isBooking,
    status: "pending",
  };
}
