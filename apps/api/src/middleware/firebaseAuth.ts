import type { NextFunction, Request, Response } from "express";
import { getAuth, isFirebaseEnabled } from "../lib/firebase.js";
import { ensureUserProfile } from "../services/users.js";
import { UnauthorizedError } from "../errors.js";

export async function firebaseAuth(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith("Bearer ")) {
    res.status(401).json({ error: "Missing authorization token", code: "unauthorized" });
    return;
  }

  const token = authHeader.slice(7);

  if (!isFirebaseEnabled()) {
    if (token.startsWith("dev:")) {
      req.user = { uid: token.slice(4), email: "dev@promptos.local" };
      next();
      return;
    }
    req.user = { uid: "dev-user", email: "dev@promptos.local" };
    next();
    return;
  }

  try {
    const auth = getAuth();
    if (!auth) throw new UnauthorizedError();
    const decoded = await auth.verifyIdToken(token);
    req.user = { uid: decoded.uid, email: decoded.email ?? "" };

    ensureUserProfile(decoded.uid, decoded.email ?? "", decoded.name).catch((err) => {
      console.error("[auth] profile sync failed:", err);
    });

    next();
  } catch {
    res.status(401).json({ error: "Invalid token", code: "unauthorized" });
  }
}

export function optionalAuth(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  const authHeader = req.headers.authorization;
  if (!authHeader) {
    next();
    return;
  }
  firebaseAuth(req, res, next).catch(next);
}
