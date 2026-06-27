import { Router } from "express";
import {
  ConnectSubscriptionSchema,
  DisconnectSubscriptionSchema,
  UpdateSubscriptionModelsSchema,
  TOOL_REGISTRY,
} from "@promptos/shared";
import { validateApiKey } from "../services/executor.js";
import { listModelsForTool, looksStaleModelCatalog } from "../services/modelCatalog.js";
import {
  getApiKey,
  getConnectedTools,
  getMonthlySpend,
  refreshSubscriptionModels,
  removeApiKey,
  storeApiKey,
  storeLocalTool,
  updateSubscriptionModels,
} from "../services/firestore.js";
import { InvalidApiKeyError } from "../errors.js";
import { connectRateLimit } from "../middleware/rateLimit.js";

export const subscriptionsRouter = Router();

async function syncToolModels(
  uid: string,
  toolId: import("@promptos/shared").ToolId,
): Promise<Awaited<ReturnType<typeof refreshSubscriptionModels>>> {
  if (toolId === "local_llama") return null;

  const apiKey = await getApiKey(uid, toolId);
  if (!apiKey) return null;

  const modelsAvailable = await listModelsForTool(toolId, apiKey);
  return refreshSubscriptionModels(uid, toolId, modelsAvailable);
}

subscriptionsRouter.get("/", async (req, res) => {
  const uid = req.user!.uid;
  let tools = await getConnectedTools(uid);

  const stale = tools.filter(
    (t) => t.isActive && looksStaleModelCatalog(t.toolId, t.modelsAvailable),
  );

  if (stale.length > 0) {
    const refreshed = await Promise.all(
      stale.map(async (t) => {
        try {
          return (await syncToolModels(uid, t.toolId)) ?? t;
        } catch {
          return t;
        }
      }),
    );
    const refreshedById = new Map(refreshed.map((t) => [t.toolId, t]));
    tools = tools.map((t) => refreshedById.get(t.toolId) ?? t);
  }

  const spend = await getMonthlySpend(uid);
  res.json({
    tools: tools.map((t) => ({
      toolId: t.toolId,
      name: t.name,
      modelsAvailable: t.modelsAvailable,
      enabledModels: t.enabledModels ?? t.modelsAvailable,
      isActive: t.isActive,
      connectedAt: t.connectedAt,
      lastUsedAt: t.lastUsedAt,
    })),
    totalMonthlyEstimate: spend.totalUSD,
  });
});

subscriptionsRouter.post("/connect", connectRateLimit, async (req, res) => {
  const body = ConnectSubscriptionSchema.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: "Invalid request", code: "validation_error" });
    return;
  }

  const uid = req.user!.uid;
  const { toolId, apiKey, preferredModel } = body.data;

  try {
    if (toolId === "local_llama") {
      const modelsAvailable = preferredModel
        ? [preferredModel, ...TOOL_REGISTRY.local_llama.models.filter((m) => m !== preferredModel)]
        : [...TOOL_REGISTRY.local_llama.models];
      await storeLocalTool(uid, modelsAvailable);
      res.json({ success: true, toolId, modelsAvailable });
      return;
    }

    if (!apiKey) {
      res.status(400).json({ error: "API key is required", code: "validation_error" });
      return;
    }

    const modelsAvailable = await validateApiKey(toolId, apiKey);
    await storeApiKey(uid, toolId, apiKey, modelsAvailable);
    res.json({ success: true, toolId, modelsAvailable });
  } catch (err) {
    if (err instanceof InvalidApiKeyError) {
      res.status(401).json({ error: err.message, code: err.code, toolId });
      return;
    }
    res.status(500).json({
      error: err instanceof Error ? err.message : "Connection failed",
      code: "connection_failed",
    });
  }
});

subscriptionsRouter.delete("/disconnect", async (req, res) => {
  const body = DisconnectSubscriptionSchema.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: "Invalid request", code: "validation_error" });
    return;
  }

  const uid = req.user!.uid;
  await removeApiKey(uid, body.data.toolId);
  res.json({ success: true });
});

subscriptionsRouter.patch("/models", async (req, res) => {
  const body = UpdateSubscriptionModelsSchema.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: "Invalid request", code: "validation_error" });
    return;
  }

  const uid = req.user!.uid;
  const { toolId, enabledModels } = body.data;
  const updated = await updateSubscriptionModels(uid, toolId, enabledModels);
  if (!updated) {
    res.status(404).json({ error: "Tool not connected or no valid models", code: "not_found" });
    return;
  }

  res.json({
    success: true,
    toolId,
    modelsAvailable: updated.modelsAvailable,
    enabledModels: updated.enabledModels ?? updated.modelsAvailable,
  });
});

subscriptionsRouter.post("/refresh-models", async (req, res) => {
  const body = DisconnectSubscriptionSchema.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: "Invalid request", code: "validation_error" });
    return;
  }

  const uid = req.user!.uid;
  const { toolId } = body.data;

  if (toolId === "local_llama") {
    res.json({
      success: true,
      toolId,
      modelsAvailable: TOOL_REGISTRY.local_llama.models,
      enabledModels: TOOL_REGISTRY.local_llama.models,
    });
    return;
  }

  const apiKey = await getApiKey(uid, toolId);
  if (!apiKey) {
    res.status(404).json({ error: "Tool not connected", code: "not_found" });
    return;
  }

  try {
    const updated = await syncToolModels(uid, toolId);
    if (!updated) {
      res.status(404).json({ error: "Tool not connected", code: "not_found" });
      return;
    }
    res.json({
      success: true,
      toolId,
      modelsAvailable: updated.modelsAvailable,
      enabledModels: updated.enabledModels ?? updated.modelsAvailable,
    });
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : "Could not refresh models",
      code: "refresh_failed",
    });
  }
});

subscriptionsRouter.post("/refresh-all", async (req, res) => {
  const uid = req.user!.uid;
  const tools = await getConnectedTools(uid);
  const updatedTools = [];

  for (const tool of tools) {
    if (!tool.isActive || tool.toolId === "local_llama") continue;
    try {
      const updated = await syncToolModels(uid, tool.toolId);
      if (updated) updatedTools.push(updated);
    } catch {
      // keep going for other providers
    }
  }

  res.json({
    success: true,
    tools: updatedTools.map((t) => ({
      toolId: t.toolId,
      modelsAvailable: t.modelsAvailable,
      enabledModels: t.enabledModels ?? t.modelsAvailable,
    })),
  });
});
