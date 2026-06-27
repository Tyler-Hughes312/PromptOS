import { google } from "googleapis";
import type { WorkspaceLink } from "@promptos/shared";
import { getGoogleTokens, storeGoogleTokens, removeGoogleTokens } from "../firestore.js";

function devPreviewLink(
  type: WorkspaceLink["type"],
  title: string,
  content: string,
): WorkspaceLink {
  return {
    type,
    title: `${title} (preview)`,
    url: "",
    content,
  };
}

const SCOPES = [
  "https://www.googleapis.com/auth/documents",
  "https://www.googleapis.com/auth/presentations",
  "https://www.googleapis.com/auth/spreadsheets",
  "https://www.googleapis.com/auth/drive.file",
  "https://www.googleapis.com/auth/userinfo.email",
];

export function isGoogleOAuthConfigured(): boolean {
  return Boolean(process.env.GOOGLE_OAUTH_CLIENT_ID && process.env.GOOGLE_OAUTH_CLIENT_SECRET);
}

function createOAuthClient(redirectUri?: string) {
  return new google.auth.OAuth2(
    process.env.GOOGLE_OAUTH_CLIENT_ID,
    process.env.GOOGLE_OAUTH_CLIENT_SECRET,
    redirectUri,
  );
}

export function getGoogleAuthUrl(redirectUri: string): string {
  if (!isGoogleOAuthConfigured()) {
    throw new Error("Google OAuth not configured");
  }
  const client = createOAuthClient(redirectUri);
  return client.generateAuthUrl({
    access_type: "offline",
    prompt: "consent",
    scope: SCOPES,
    redirect_uri: redirectUri,
  });
}

export async function connectGoogleAccount(
  uid: string,
  code: string,
  redirectUri: string,
): Promise<{ email: string }> {
  if (!isGoogleOAuthConfigured()) {
    throw new Error(
      "Google Workspace OAuth is not configured on the server. Set GOOGLE_OAUTH_CLIENT_ID and GOOGLE_OAUTH_CLIENT_SECRET.",
    );
  }

  const client = createOAuthClient(redirectUri);
  const { tokens } = await client.getToken({ code, redirect_uri: redirectUri });
  if (!tokens.access_token) {
    throw new Error("Failed to obtain Google access token");
  }

  client.setCredentials(tokens);
  const oauth2 = google.oauth2({ version: "v2", auth: client });
  const profile = await oauth2.userinfo.get();
  const email = profile.data.email ?? "unknown@gmail.com";

  await storeGoogleTokens(uid, {
    accessToken: tokens.access_token,
    refreshToken: tokens.refresh_token ?? "",
    email,
    expiresAt: tokens.expiry_date
      ? new Date(tokens.expiry_date).toISOString()
      : new Date(Date.now() + 3600 * 1000).toISOString(),
  });

  return { email };
}

/** Local API dev only — mock Workspace tokens when OAuth credentials are absent. */
export async function connectGoogleAccountDev(uid: string): Promise<{ email: string }> {
  await storeGoogleTokens(uid, {
    accessToken: "dev-access",
    refreshToken: "dev-refresh",
    email: "dev@promptos.local",
    expiresAt: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString(),
  });
  return { email: "dev@promptos.local" };
}

async function getAuthorizedClient(uid: string) {
  const stored = await getGoogleTokens(uid);
  if (!stored) return null;

  if (!isGoogleOAuthConfigured()) {
    const client = createOAuthClient();
    client.setCredentials({ access_token: stored.accessToken });
    return client;
  }

  const client = createOAuthClient();
  client.setCredentials({
    access_token: stored.accessToken,
    refresh_token: stored.refreshToken,
  });

  client.on("tokens", (tokens) => {
    if (tokens.access_token) {
      storeGoogleTokens(uid, {
        accessToken: tokens.access_token,
        refreshToken: tokens.refresh_token ?? stored.refreshToken,
        email: stored.email,
        expiresAt: tokens.expiry_date
          ? new Date(tokens.expiry_date).toISOString()
          : stored.expiresAt,
      }).catch(() => {});
    }
  });

  return client;
}

export async function createGoogleDoc(
  uid: string,
  title: string,
  content: string,
): Promise<WorkspaceLink> {
  const auth = await getAuthorizedClient(uid);
  if (!auth) {
    throw new Error("Connect Google Workspace first");
  }

  if (!isGoogleOAuthConfigured()) {
    return devPreviewLink("doc", title, content);
  }

  const docs = google.docs({ version: "v1", auth });
  const created = await docs.documents.create({ requestBody: { title } });
  const documentId = created.data.documentId;
  if (!documentId) throw new Error("Failed to create document");

  await docs.documents.batchUpdate({
    documentId,
    requestBody: {
      requests: [{ insertText: { location: { index: 1 }, text: content } }],
    },
  });

  return {
    type: "doc",
    title,
    url: `https://docs.google.com/document/d/${documentId}/edit`,
  };
}

export async function createGoogleSlides(
  uid: string,
  title: string,
  slides: Array<{ title: string; body: string }>,
): Promise<WorkspaceLink> {
  const auth = await getAuthorizedClient(uid);
  if (!auth) {
    throw new Error("Connect Google Workspace first");
  }

  if (!isGoogleOAuthConfigured()) {
    const content = slides.map((s) => `# ${s.title}\n${s.body}`).join("\n\n");
    return devPreviewLink("slides", title, content);
  }

  const slidesApi = google.slides({ version: "v1", auth });
  const created = await slidesApi.presentations.create({ requestBody: { title } });
  const presentationId = created.data.presentationId;
  if (!presentationId) throw new Error("Failed to create presentation");

  const requests: Array<Record<string, unknown>> = [];

  for (let i = 0; i < slides.length; i++) {
    const slideId = `slide_${i}_${Date.now()}`;
    requests.push({
      createSlide: {
        objectId: slideId,
        insertionIndex: i + 1,
        slideLayoutReference: { predefinedLayout: "TITLE_AND_BODY" },
      },
    });
  }

  if (requests.length > 0) {
    await slidesApi.presentations.batchUpdate({
      presentationId,
      requestBody: { requests },
    });
  }

  const presentation = await slidesApi.presentations.get({ presentationId });
  const allSlides = presentation.data.slides ?? [];
  const contentSlides = allSlides.slice(1, 1 + slides.length);

  const textRequests: Array<Record<string, unknown>> = [];
  for (let i = 0; i < slides.length && i < contentSlides.length; i++) {
    const page = contentSlides[i];
    for (const element of page?.pageElements ?? []) {
      const placeholder = element.shape?.placeholder?.type;
      const objectId = element.objectId;
      if (!objectId) continue;
      if (placeholder === "TITLE") {
        textRequests.push({
          insertText: { objectId, text: slides[i]!.title, insertionIndex: 0 },
        });
      }
      if (placeholder === "BODY") {
        textRequests.push({
          insertText: { objectId, text: slides[i]!.body, insertionIndex: 0 },
        });
      }
    }
  }

  if (textRequests.length > 0) {
    await slidesApi.presentations.batchUpdate({
      presentationId,
      requestBody: { requests: textRequests },
    });
  }

  return {
    type: "slides",
    title,
    url: `https://docs.google.com/presentation/d/${presentationId}/edit`,
  };
}

export async function createGoogleSheet(
  uid: string,
  title: string,
  headers: string[],
  rows: string[][],
): Promise<WorkspaceLink> {
  const auth = await getAuthorizedClient(uid);
  if (!auth) {
    throw new Error("Connect Google Workspace first");
  }

  if (!isGoogleOAuthConfigured()) {
    const content = [
      headers.join("\t"),
      ...rows.map((r) => r.join("\t")),
    ].join("\n");
    return devPreviewLink("sheet", title, content);
  }

  const sheetsApi = google.sheets({ version: "v4", auth });
  const created = await sheetsApi.spreadsheets.create({
    requestBody: {
      properties: { title },
      sheets: [{ properties: { title: "Sheet1" } }],
    },
  });

  const spreadsheetId = created.data.spreadsheetId;
  if (!spreadsheetId) throw new Error("Failed to create spreadsheet");

  const values = [headers, ...rows];
  if (values.length > 0 && headers.length > 0) {
    await sheetsApi.spreadsheets.values.update({
      spreadsheetId,
      range: "Sheet1!A1",
      valueInputOption: "USER_ENTERED",
      requestBody: { values },
    });
  }

  return {
    type: "sheet",
    title,
    url: `https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit`,
  };
}

export async function disconnectGoogleAccount(uid: string): Promise<void> {
  await removeGoogleTokens(uid);
}
