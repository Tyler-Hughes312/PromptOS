import { Router } from "express";
import {
  CreateWorkspaceDocSchema,
  CreateWorkspaceSheetSchema,
  CreateWorkspaceSlidesSchema,
  GoogleConnectSchema,
} from "@promptos/shared";
import {
  connectGoogleAccount,
  connectGoogleAccountDev,
  createGoogleDoc,
  createGoogleSheet,
  createGoogleSlides,
  disconnectGoogleAccount,
  getGoogleAuthUrl,
  isGoogleOAuthConfigured,
} from "../services/google/workspace.js";
import { getGoogleConnectionStatus } from "../services/firestore.js";
import { isFirebaseEnabled } from "../lib/firebase.js";

export const googleRouter = Router();

googleRouter.get("/status", async (req, res) => {
  const uid = req.user!.uid;
  const status = await getGoogleConnectionStatus(uid);
  res.json({
    ...status,
    oauthConfigured: isGoogleOAuthConfigured(),
  });
});

googleRouter.get("/auth-url", (req, res) => {
  const redirectUri = req.query.redirectUri;
  if (typeof redirectUri !== "string" || redirectUri.length < 3) {
    res.status(400).json({ error: "redirectUri query param required", code: "validation_error" });
    return;
  }

  if (!isGoogleOAuthConfigured()) {
    res.json({
      url: null,
      devMode: false,
      oauthConfigured: false,
      message:
        "Google Workspace OAuth is not configured on the server. Set GOOGLE_OAUTH_CLIENT_ID and GOOGLE_OAUTH_CLIENT_SECRET.",
    });
    return;
  }

  try {
    const url = getGoogleAuthUrl(redirectUri);
    res.json({ url });
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : "Failed to generate auth URL",
      code: "oauth_error",
    });
  }
});

googleRouter.post("/connect", async (req, res) => {
  const body = GoogleConnectSchema.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: "Invalid request", code: "validation_error" });
    return;
  }

  const uid = req.user!.uid;
  try {
    const { email } = await connectGoogleAccount(uid, body.data.code, body.data.redirectUri);
    res.json({ connected: true, email });
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : "Google connection failed",
      code: "oauth_error",
    });
  }
});

googleRouter.post("/connect-dev", async (req, res) => {
  if (isFirebaseEnabled() || isGoogleOAuthConfigured()) {
    res.status(403).json({
      error: "Dev Google connect is only available for local API development",
      code: "forbidden",
    });
    return;
  }

  const uid = req.user!.uid;
  try {
    const { email } = await connectGoogleAccountDev(uid);
    res.json({ connected: true, email, isDevMode: true });
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : "Dev connect failed",
      code: "oauth_error",
    });
  }
});

googleRouter.delete("/disconnect", async (req, res) => {
  const uid = req.user!.uid;
  await disconnectGoogleAccount(uid);
  res.json({ success: true });
});

googleRouter.post("/documents", async (req, res) => {
  const body = CreateWorkspaceDocSchema.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: "Invalid request", code: "validation_error" });
    return;
  }

  const uid = req.user!.uid;
  const status = await getGoogleConnectionStatus(uid);
  if (!status.connected) {
    res.status(400).json({ error: "Connect Google Workspace first", code: "not_connected" });
    return;
  }

  try {
    const link = await createGoogleDoc(uid, body.data.title, body.data.content);
    res.json(link);
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : "Failed to create document",
      code: "workspace_error",
    });
  }
});

googleRouter.post("/slides", async (req, res) => {
  const body = CreateWorkspaceSlidesSchema.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: "Invalid request", code: "validation_error" });
    return;
  }

  const uid = req.user!.uid;
  const status = await getGoogleConnectionStatus(uid);
  if (!status.connected) {
    res.status(400).json({ error: "Connect Google Workspace first", code: "not_connected" });
    return;
  }

  try {
    const link = await createGoogleSlides(uid, body.data.title, body.data.slides);
    res.json(link);
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : "Failed to create slides",
      code: "workspace_error",
    });
  }
});

googleRouter.post("/sheets", async (req, res) => {
  const body = CreateWorkspaceSheetSchema.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: "Invalid request", code: "validation_error" });
    return;
  }

  const uid = req.user!.uid;
  const status = await getGoogleConnectionStatus(uid);
  if (!status.connected) {
    res.status(400).json({ error: "Connect Google Workspace first", code: "not_connected" });
    return;
  }

  try {
    const link = await createGoogleSheet(uid, body.data.title, body.data.headers, body.data.rows);
    res.json(link);
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : "Failed to create spreadsheet",
      code: "workspace_error",
    });
  }
});
