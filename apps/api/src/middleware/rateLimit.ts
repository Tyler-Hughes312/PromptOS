import type { NextFunction, Request, Response } from "express";
import { getDailyPromptCount } from "../services/firestore.js";
import { RateLimitError } from "../errors.js";

const devRateLimits = new Map<string, number>();

function todayKey(uid: string, bucket: string): string {
  return `${uid}:${bucket}:${new Date().toDateString()}`;
}

async function getDailyCount(uid: string, bucket: string): Promise<number> {
  if (bucket === "prompt") {
    return getDailyPromptCount(uid);
  }
  return devRateLimits.get(todayKey(uid, bucket)) ?? 0;
}

function incrementDevCount(uid: string, bucket: string): void {
  const key = todayKey(uid, bucket);
  devRateLimits.set(key, (devRateLimits.get(key) ?? 0) + 1);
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
        incrementDevCount(uid, bucket);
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

/** Agent missions: 30 plan/execute requests per day */
export const agentRateLimit = createRateLimit("agent", 30);

/** Skill generation: 20 requests per day */
export const skillGenerateRateLimit = createRateLimit("skill_generate", 20);

/** Tool connect attempts: 20 per day */
export const connectRateLimit = createRateLimit("connect", 20);
