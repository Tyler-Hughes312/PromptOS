import type { NextFunction, Request, Response } from "express";
import {
  getDailyActionCount,
  getDailyPromptCount,
  logRateLimitAction,
} from "../services/firestore.js";
import { RateLimitError } from "../errors.js";

async function getDailyCount(uid: string, bucket: string): Promise<number> {
  if (bucket === "prompt") {
    return getDailyPromptCount(uid);
  }
  return getDailyActionCount(uid, bucket);
}

export function createRateLimit(bucket: string, limit: number) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const uid = req.user?.uid ?? "dev-user";
      const count = await getDailyCount(uid, bucket);
      if (count >= limit) {
        res.setHeader("Retry-After", "86400");
        throw new RateLimitError();
      }
      if (bucket !== "prompt") {
        await logRateLimitAction(uid, bucket);
      }
      next();
    } catch (err) {
      if (err instanceof RateLimitError) {
        res.status(429).json({ error: err.message, code: err.code });
        return;
      }
      next();
    }
  };
}

/** 100 prompts/day — count tracked via Firestore promptHistory */
export const rateLimit = createRateLimit("prompt", 100);

/** Agent plan/execute/confirm: 30 requests per day */
export const agentRateLimit = createRateLimit("agent", 30);

/** Skill generation: 20 requests per day */
export const skillGenerateRateLimit = createRateLimit("skill_generate", 20);

/** Tool connect attempts: 20 per day */
export const connectRateLimit = createRateLimit("connect", 20);
