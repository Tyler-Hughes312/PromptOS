import { Router } from "express";
import { HealthResponseSchema } from "@promptos/shared";

export const healthRouter = Router();

healthRouter.get("/health", (_req, res) => {
  res.json(
    HealthResponseSchema.parse({
      status: "ok",
      version: "0.1.0",
      timestamp: new Date().toISOString(),
    }),
  );
});
