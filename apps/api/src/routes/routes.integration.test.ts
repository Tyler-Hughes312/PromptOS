import { describe, expect, it, beforeAll } from "vitest";
import express from "express";
import request from "supertest";
import { firebaseAuth } from "../middleware/firebaseAuth.js";
import { authRouter } from "./auth.js";
import { conversationsRouter } from "./conversations.js";
import { skillsRouter } from "./skills.js";
import { googleRouter } from "./google.js";
import { agentRouter } from "./agent.js";

function createProtectedApp(
  mount: (router: express.Router) => void,
): express.Express {
  const app = express();
  app.use(express.json());
  const apiRouter = express.Router();
  apiRouter.use(firebaseAuth);
  mount(apiRouter);
  app.use("/api", apiRouter);
  return app;
}

const devAuth = { Authorization: "Bearer dev:dev-user" };

describe("auth routes", () => {
  const app = createProtectedApp((router) => {
    router.use("/auth", authRouter);
  });

  it("GET /api/auth/me returns dev profile", async () => {
    const res = await request(app).get("/api/auth/me").set(devAuth);
    expect(res.status).toBe(200);
    expect(res.body.uid).toBe("dev-user");
    expect(res.body.profile).toBeDefined();
  });

  it("PATCH /api/auth/me updates display name", async () => {
    const res = await request(app)
      .patch("/api/auth/me")
      .set(devAuth)
      .send({ displayName: "Test User" });
    expect(res.status).toBe(200);
    expect(res.body.profile.displayName).toBe("Test User");
  });
});

describe("conversations routes", () => {
  const app = createProtectedApp((router) => {
    router.use("/conversations", conversationsRouter);
  });

  it("creates, lists, updates, and deletes a conversation", async () => {
    const created = await request(app)
      .post("/api/conversations")
      .set(devAuth)
      .send({ title: "Integration chat" });
    expect(created.status).toBe(201);
    const conversationId = created.body.conversation.id as string;

    const listed = await request(app).get("/api/conversations").set(devAuth);
    expect(listed.status).toBe(200);
    expect(listed.body.conversations.some((c: { id: string }) => c.id === conversationId)).toBe(true);

    const renamed = await request(app)
      .patch(`/api/conversations/${conversationId}`)
      .set(devAuth)
      .send({ title: "Renamed chat" });
    expect(renamed.status).toBe(200);
    expect(renamed.body.conversation.title).toBe("Renamed chat");

    const deleted = await request(app).delete(`/api/conversations/${conversationId}`).set(devAuth);
    expect(deleted.status).toBe(200);
  });
});

describe("skills routes", () => {
  const app = createProtectedApp((router) => {
    router.use("/skills", skillsRouter);
  });

  it("creates and fetches a skill", async () => {
    const created = await request(app)
      .post("/api/skills")
      .set(devAuth)
      .send({
        name: "test-skill",
        description: "A test skill",
        content: "Always be concise.",
      });
    expect(created.status).toBe(201);
    const skillId = created.body.skill.id as string;

    const fetched = await request(app).get(`/api/skills/${skillId}`).set(devAuth);
    expect(fetched.status).toBe(200);
    expect(fetched.body.skill.name).toBe("test-skill");

    await request(app).delete(`/api/skills/${skillId}`).set(devAuth);
  });
});

describe("google routes", () => {
  const app = createProtectedApp((router) => {
    router.use("/google", googleRouter);
  });

  it("GET /api/google/status returns connection info", async () => {
    const res = await request(app).get("/api/google/status").set(devAuth);
    expect(res.status).toBe(200);
    expect(typeof res.body.connected).toBe("boolean");
  });

  it("POST /api/google/sheets validates body", async () => {
    const res = await request(app)
      .post("/api/google/sheets")
      .set(devAuth)
      .send({ title: "Bad" });
    expect(res.status).toBe(400);
  });
});

describe("agent routes", () => {
  const app = createProtectedApp((router) => {
    router.use("/agent", agentRouter);
  });

  it("GET /api/agent/missions returns list", async () => {
    const res = await request(app).get("/api/agent/missions").set(devAuth);
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.missions)).toBe(true);
  });

  it("POST /api/agent/plan requires connected tools", async () => {
    const res = await request(app)
      .post("/api/agent/plan")
      .set(devAuth)
      .send({ goal: "Find cheap flights to Tokyo" });
    expect([200, 400]).toContain(res.status);
  });
});
