import { Router } from "express";
import { UpdateProfileSchema, VerifyTokenSchema } from "@promptos/shared";
import { getAuth, isFirebaseEnabled } from "../lib/firebase.js";
import { ensureUserProfile, getUserProfile, updateUserProfile } from "../services/users.js";

export const authRouter = Router();

export async function verifyTokenHandler(req: import("express").Request, res: import("express").Response) {
  const body = VerifyTokenSchema.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: "Invalid request", code: "validation_error" });
    return;
  }

  if (!isFirebaseEnabled()) {
    res.json({ uid: "dev-user", email: "dev@promptos.local", dev: true });
    return;
  }

  try {
    const auth = getAuth();
    if (!auth) throw new Error("Firebase not initialized");
    const decoded = await auth.verifyIdToken(body.data.idToken);
    const profile = await ensureUserProfile(decoded.uid, decoded.email ?? "", decoded.name);
    res.json({ uid: decoded.uid, email: decoded.email, profile });
  } catch {
    res.status(401).json({ error: "Invalid token", code: "unauthorized" });
  }
}

authRouter.post("/sync", async (req, res) => {
  const user = req.user!;
  const profile = await ensureUserProfile(user.uid, user.email ?? "");
  res.json({ profile });
});

authRouter.get("/me", async (req, res) => {
  const user = req.user!;
  let profile = await getUserProfile(user.uid);
  if (!profile) {
    profile = await ensureUserProfile(user.uid, user.email ?? "");
  }
  res.json({ uid: user.uid, email: user.email, profile });
});

authRouter.patch("/me", async (req, res) => {
  const body = UpdateProfileSchema.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: "Invalid request", code: "validation_error" });
    return;
  }

  const user = req.user!;
  await ensureUserProfile(user.uid, user.email ?? "");
  const profile = await updateUserProfile(user.uid, body.data);
  if (!profile) {
    res.status(404).json({ error: "User not found", code: "not_found" });
    return;
  }
  res.json({ profile });
});

authRouter.delete("/me", async (req, res) => {
  if (!isFirebaseEnabled()) {
    res.json({ success: true });
    return;
  }

  const auth = getAuth();
  if (!auth) {
    res.status(503).json({ error: "Auth unavailable", code: "service_unavailable" });
    return;
  }

  try {
    await auth.deleteUser(req.user!.uid);
    res.json({ success: true });
  } catch {
    res.status(500).json({ error: "Failed to delete account", code: "delete_failed" });
  }
});
