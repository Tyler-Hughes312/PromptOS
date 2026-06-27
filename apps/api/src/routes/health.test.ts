import { describe, expect, it } from "vitest";
import express from "express";
import request from "supertest";
import { healthRouter } from "./health.js";

describe("GET /health", () => {
  it("returns ok status", async () => {
    const app = express();
    app.use(healthRouter);
    const res = await request(app).get("/health");
    expect(res.status).toBe(200);
    expect(res.body.status).toBe("ok");
  });
});
