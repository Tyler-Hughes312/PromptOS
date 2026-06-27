import { beforeEach, describe, expect, it } from "vitest";
import { getMonthlySpend, getMonthlyUsageHistory, logUsageEvent } from "./firestore.js";

describe("usage tracking (dev mode)", () => {
  const uid = "test-user-usage";

  beforeEach(async () => {
    await logUsageEvent(uid, {
      toolId: "openai",
      model: "gpt-4o-mini",
      inputTokens: 100,
      outputTokens: 50,
      costUSD: 0.0012,
    });
  });

  it("records spend in dev mode without Firestore", async () => {
    const spend = await getMonthlySpend(uid);
    expect(spend.totalUSD).toBeGreaterThan(0);
    expect(spend.byTool.openai).toBe(0.0012);
  });

  it("builds monthly usage history in dev mode", async () => {
    const { history, promptCount } = await getMonthlyUsageHistory(uid);
    expect(promptCount).toBeGreaterThan(0);
    expect(history.length).toBeGreaterThan(0);
    expect(history[0]?.costUSD).toBeGreaterThan(0);
  });
});
