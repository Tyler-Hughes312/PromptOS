import { Router } from "express";
import { getConnectedTools, getMonthlySpend, getMonthlyUsageHistory } from "../services/firestore.js";

export const analyticsRouter = Router();

analyticsRouter.get("/spend", async (req, res) => {
  const uid = req.user!.uid;
  const spend = await getMonthlySpend(uid);
  const tools = await getConnectedTools(uid);
  const { history, promptCount } = await getMonthlyUsageHistory(uid);

  const unusedTools = tools.filter((t) => !(spend.byTool[t.toolId] ?? 0)).map((t) => t.toolId);

  res.json({
    thisMonth: {
      totalUSD: spend.totalUSD,
      byTool: spend.byTool,
      promptCount,
    },
    byTool: spend.byTool,
    history,
    wastedSpend: unusedTools,
  });
});
