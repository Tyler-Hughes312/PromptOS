import { Router, type Response } from "express";
import type { AgentPlan } from "@promptos/shared";
import { AgentConfirmSchema, AgentExecuteSchema, AgentPlanRequestSchema } from "@promptos/shared";
import { createAgentPlan } from "../services/agent/taskPlanner.js";
import {
  executeAgentPlan,
  resumeAfterConfirmation,
  type StepUpdate,
} from "../services/agent/toolCaller.js";
import { closeSession } from "../services/agent/browserAgent.js";
import {
  countActiveAgentSessions,
  getAgentSession,
  getConnectedTools,
  listAgentSessions,
  saveAgentSession,
} from "../services/firestore.js";
import { routeToModel } from "../services/router.js";
import { classifyIntent } from "../services/classifier.js";
import { agentRateLimit } from "../middleware/rateLimit.js";

export const agentRouter = Router();

const MAX_ACTIVE_MISSIONS = 3;

function sendSse(res: Response, type: string, data: unknown): void {
  res.write(`data: ${JSON.stringify({ type, data })}\n\n`);
}

async function loadSessionPlan(
  uid: string,
  taskId: string,
): Promise<{ plan: AgentPlan; model: string } | null> {
  const session = await getAgentSession(uid, taskId);
  const plan = session?.plan as AgentPlan | undefined;
  if (!plan) return null;

  const model =
    typeof session?.plannerModel === "string" ? session.plannerModel : "claude-sonnet-4-5";
  return { plan, model };
}

agentRouter.get("/missions", async (req, res) => {
  const uid = req.user!.uid;
  const missions = await listAgentSessions(uid);
  res.json({ missions });
});

agentRouter.post("/plan", agentRateLimit, async (req, res) => {
  const body = AgentPlanRequestSchema.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: "Invalid request", code: "validation_error" });
    return;
  }

  const uid = req.user!.uid;
  const connected = await getConnectedTools(uid);
  if (connected.length === 0) {
    res.status(400).json({ error: "Connect at least one AI tool first", code: "no_tools" });
    return;
  }

  const activeCount = await countActiveAgentSessions(uid);
  if (activeCount >= MAX_ACTIVE_MISSIONS) {
    res.status(429).json({
      error: `Maximum ${MAX_ACTIVE_MISSIONS} active missions. Complete or cancel one first.`,
      code: "mission_limit",
    });
    return;
  }

  const classification = classifyIntent(body.data.goal);
  const routing = routeToModel(classification, connected, classification.estimatedTokens);

  const plan = await createAgentPlan(uid, body.data.goal, routing.selectedTool, routing.selectedModel);

  await saveAgentSession(uid, plan.taskId, {
    goal: plan.goal,
    plan,
    status: "awaiting_approval",
    startedAt: new Date().toISOString(),
    screenshots: [],
    stepUpdates: [],
    plannerModel: routing.selectedModel,
  });

  res.json({ taskId: plan.taskId, plan });
});

agentRouter.post("/execute", agentRateLimit, async (req, res) => {
  const body = AgentExecuteSchema.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: "Invalid request", code: "validation_error" });
    return;
  }

  const uid = req.user!.uid;
  const loaded = await loadSessionPlan(uid, body.data.taskId);
  if (!loaded) {
    res.status(404).json({ error: "Task not found", code: "not_found" });
    return;
  }

  const { plan, model } = loaded;
  const sessionId = body.data.taskId;
  const stepUpdates: StepUpdate[] = [];

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.flushHeaders();

  try {
    const result = await executeAgentPlan(
      uid,
      sessionId,
      plan,
      body.data.approvedSteps,
      (update) => {
        stepUpdates.push(update);
        void saveAgentSession(uid, sessionId, {
          stepUpdates,
          status: "running",
        });
        sendSse(res, "agent_step", update);
      },
      model,
    );

    if (result.paused && result.confirmPayload) {
      await saveAgentSession(uid, sessionId, {
        status: "awaiting_confirmation",
        stepUpdates,
      });
      sendSse(res, "agent_confirm", result.confirmPayload);
      sendSse(res, "done", { taskId: sessionId, paused: true });
      res.end();
      return;
    }

    await saveAgentSession(uid, sessionId, {
      status: "completed",
      completedAt: new Date().toISOString(),
      stepUpdates,
      finalAnswer: result.finalAnswer,
    });
    sendSse(res, "done", { taskId: sessionId, finalAnswer: result.finalAnswer });
  } catch (err) {
    await saveAgentSession(uid, sessionId, {
      status: "failed",
      completedAt: new Date().toISOString(),
      stepUpdates,
      error: err instanceof Error ? err.message : String(err),
    });
    sendSse(res, "error", { message: err instanceof Error ? err.message : "Execution failed" });
  }

  res.end();
});

agentRouter.post("/confirm", agentRateLimit, async (req, res) => {
  const body = AgentConfirmSchema.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: "Invalid request", code: "validation_error" });
    return;
  }

  const uid = req.user!.uid;
  const { taskId, stepId, approved } = body.data;
  const stepUpdates: StepUpdate[] = [];

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.flushHeaders();

  try {
    const result = await resumeAfterConfirmation(uid, taskId, stepId, approved, (update) => {
      stepUpdates.push(update);
      void saveAgentSession(uid, taskId, { stepUpdates, status: "running" });
      sendSse(res, "agent_step", update);
    });

    await saveAgentSession(uid, taskId, {
      status: "completed",
      completedAt: new Date().toISOString(),
      stepUpdates,
      finalAnswer: result.finalAnswer,
    });
    sendSse(res, "done", { taskId, finalAnswer: result.finalAnswer });
  } catch (err) {
    await saveAgentSession(uid, taskId, {
      status: "failed",
      error: err instanceof Error ? err.message : String(err),
    });
    sendSse(res, "error", { message: err instanceof Error ? err.message : "Confirmation failed" });
  }

  res.end();
});

agentRouter.get("/session/:sessionId", async (req, res) => {
  const uid = req.user!.uid;
  const session = await getAgentSession(uid, req.params.sessionId!);
  if (!session) {
    res.status(404).json({ error: "Session not found", code: "not_found" });
    return;
  }
  res.json(session);
});

agentRouter.delete("/session/:sessionId", async (req, res) => {
  const uid = req.user!.uid;
  await closeSession(req.params.sessionId!);
  await saveAgentSession(uid, req.params.sessionId!, { status: "cancelled", completedAt: new Date().toISOString() });
  res.json({ success: true });
});
