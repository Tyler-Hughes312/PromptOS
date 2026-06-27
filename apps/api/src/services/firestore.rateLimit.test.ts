import { describe, expect, it } from "vitest";
import { getDailyActionCount, logRateLimitAction } from "./firestore.js";

describe("rate limit action tracking (dev mode)", () => {
  it("increments and counts daily actions without Firestore", async () => {
    const uid = `rate-test-${Date.now()}`;
    expect(await getDailyActionCount(uid, "agent")).toBe(0);
    await logRateLimitAction(uid, "agent");
    await logRateLimitAction(uid, "agent");
    expect(await getDailyActionCount(uid, "agent")).toBe(2);
    expect(await getDailyActionCount(uid, "connect")).toBe(0);
  });
});
