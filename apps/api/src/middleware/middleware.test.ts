import { describe, expect, it, vi, beforeEach } from "vitest";
import express from "express";
import request from "supertest";
import { createRateLimit } from "./rateLimit.js";
import { firebaseAuth } from "./firebaseAuth.js";
import * as firestore from "../services/firestore.js";

vi.mock("../services/firestore.js", () => ({
  getDailyPromptCount: vi.fn(async () => 0),
  getDailyActionCount: vi.fn(async () => 0),
  logRateLimitAction: vi.fn(async () => undefined),
}));

describe("createRateLimit", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(firestore.getDailyActionCount).mockResolvedValue(0);
  });

  it("allows requests under the limit", async () => {
    const app = express();
    app.use((req, _res, next) => {
      req.user = { uid: "test-user", email: "test@test.com" };
      next();
    });
    app.use("/test", createRateLimit("test-bucket", 5), (_req, res) => {
      res.json({ ok: true });
    });

    const res = await request(app).get("/test");
    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
  });

  it("blocks requests over the limit", async () => {
    let count = 0;
    vi.mocked(firestore.getDailyActionCount).mockImplementation(async () => count++);

    const app = express();
    app.use((req, _res, next) => {
      req.user = { uid: "limited-user", email: "test@test.com" };
      next();
    });
    const limiter = createRateLimit("strict-bucket", 1);
    app.use("/test", limiter, (_req, res) => {
      res.json({ ok: true });
    });

    await request(app).get("/test");
    const res = await request(app).get("/test");
    expect(res.status).toBe(429);
    expect(res.body.code).toBe("rate_limit");
  });
});

describe("firebaseAuth dev mode", () => {
  it("accepts dev bearer token", async () => {
    const app = express();
    app.get("/protected", firebaseAuth, (req, res) => {
      res.json({ uid: req.user!.uid });
    });

    const res = await request(app)
      .get("/protected")
      .set("Authorization", "Bearer dev:my-user");

    expect(res.status).toBe(200);
    expect(res.body.uid).toBe("my-user");
  });

  it("rejects missing authorization", async () => {
    const app = express();
    app.get("/protected", firebaseAuth, (_req, res) => {
      res.json({ ok: true });
    });

    const res = await request(app).get("/protected");
    expect(res.status).toBe(401);
    expect(res.body.code).toBe("unauthorized");
  });
});
