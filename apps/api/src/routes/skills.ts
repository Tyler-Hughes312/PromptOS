import { Router } from "express";
import { CreateSkillSchema, GenerateSkillSchema, UpdateSkillSchema } from "@promptos/shared";
import { generateAndSaveSkill } from "../services/skillCreator.js";
import {
  createSkill,
  deleteSkill,
  getConnectedTools,
  getApiKey,
  getSkill,
  listSkills,
  updateSkill,
} from "../services/firestore.js";
import { routeToModel } from "../services/router.js";
import { classifyIntent } from "../services/classifier.js";
import { AppError } from "../errors.js";
import { connectRateLimit, skillGenerateRateLimit } from "../middleware/rateLimit.js";

export const skillsRouter = Router();

skillsRouter.get("/", async (req, res) => {
  const uid = req.user!.uid;
  const skills = await listSkills(uid);
  res.json({ skills });
});

skillsRouter.post("/", async (req, res) => {
  const body = CreateSkillSchema.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: "Invalid request", code: "validation_error" });
    return;
  }

  const uid = req.user!.uid;
  try {
    const skill = await createSkill(uid, {
      ...body.data,
      source: "user",
      triggers: body.data.triggers ?? [],
    });
    res.status(201).json({ skill });
  } catch (err) {
    if (err instanceof Error && err.message === "Skill limit reached") {
      res.status(400).json({ error: err.message, code: "skill_limit" });
      return;
    }
    throw err;
  }
});

skillsRouter.patch("/:skillId", async (req, res) => {
  const body = UpdateSkillSchema.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: "Invalid request", code: "validation_error" });
    return;
  }

  const uid = req.user!.uid;
  const skill = await updateSkill(uid, req.params.skillId!, body.data);
  if (!skill) {
    res.status(404).json({ error: "Skill not found", code: "not_found" });
    return;
  }
  res.json({ skill });
});

skillsRouter.delete("/:skillId", async (req, res) => {
  const uid = req.user!.uid;
  const deleted = await deleteSkill(uid, req.params.skillId!);
  if (!deleted) {
    res.status(404).json({ error: "Skill not found", code: "not_found" });
    return;
  }
  res.json({ success: true });
});

skillsRouter.post("/generate", skillGenerateRateLimit, async (req, res) => {
  const body = GenerateSkillSchema.safeParse(req.body);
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

  const classification = classifyIntent(body.data.prompt);
  const routing = routeToModel(classification, connected, classification.estimatedTokens);
  const apiKey = await getApiKey(uid, routing.selectedTool);
  if (!apiKey) {
    res.status(400).json({ error: "API key not found", code: "no_key" });
    return;
  }

  try {
    const skill = await generateAndSaveSkill(
      uid,
      body.data.prompt,
      body.data.response,
      routing.selectedTool,
      routing.selectedModel,
      apiKey,
      body.data.source ?? "bot",
    );

    if (!skill) {
      res.status(422).json({ error: "Could not generate skill", code: "generation_failed" });
      return;
    }

    res.status(201).json({ skill });
  } catch (err) {
    if (err instanceof AppError) {
      res.status(err.statusCode).json({ error: err.message, code: err.code });
      return;
    }
    res.status(500).json({
      error: err instanceof Error ? err.message : "Generation failed",
      code: "generation_failed",
    });
  }
});

skillsRouter.get("/:skillId", async (req, res) => {
  const uid = req.user!.uid;
  const skill = await getSkill(uid, req.params.skillId!);
  if (!skill) {
    res.status(404).json({ error: "Skill not found", code: "not_found" });
    return;
  }
  res.json({ skill });
});
