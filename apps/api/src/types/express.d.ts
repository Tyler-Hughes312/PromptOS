import type { Request } from "express";

declare global {
  namespace Express {
    interface Request {
      user?: { uid: string; email?: string };
    }
  }
}

export type AuthRequest = Request & { user: { uid: string; email?: string } };

export function asAuth(req: Request): AuthRequest {
  return req as AuthRequest;
}
