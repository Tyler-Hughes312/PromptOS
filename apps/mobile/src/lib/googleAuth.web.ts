import { GoogleAuthProvider, signInWithCredential, type User } from "firebase/auth";
import { getFirebaseAuth } from "./firebase";

const GOOGLE_OAUTH_PATH = "/";

export function getGoogleOAuthRedirectUri(): string {
  if (typeof window === "undefined") return "";
  return `${window.location.origin}${GOOGLE_OAUTH_PATH}`;
}

export async function signInWithGoogleIdToken(idToken: string): Promise<User> {
  const credential = GoogleAuthProvider.credential(idToken);
  const result = await signInWithCredential(getFirebaseAuth(), credential);
  return result.user;
}

/** Complete Google Workspace OAuth when returning from Google with ?code= in the URL. */
export async function tryCompleteGoogleOAuthFromUrl(
  connectWithCode: (code: string, redirectUri: string) => Promise<{ email: string }>,
): Promise<{ email: string } | null> {
  if (typeof window === "undefined") return null;

  const url = new URL(window.location.href);
  const code = url.searchParams.get("code");
  if (!code) return null;

  const redirectUri = getGoogleOAuthRedirectUri();
  for (const key of ["code", "state", "scope", "authuser", "prompt"]) {
    url.searchParams.delete(key);
  }
  const cleaned = `${url.pathname}${url.search}${url.hash}`;
  window.history.replaceState({}, "", cleaned || GOOGLE_OAUTH_PATH);

  const result = await connectWithCode(code, redirectUri);
  return result;
}

export async function connectGoogleWorkspace(
  getAuthUrl: (redirectUri: string) => Promise<{ url: string | null; devMode?: boolean; message?: string }>,
  connectWithCode: (code: string, redirectUri: string) => Promise<{ email: string }>,
): Promise<{ email: string }> {
  const pending = await tryCompleteGoogleOAuthFromUrl(connectWithCode);
  if (pending) return pending;

  const redirectUri = getGoogleOAuthRedirectUri();
  const { url, message } = await getAuthUrl(redirectUri);

  if (!url) {
    throw new Error(
      message ??
        "Google Workspace is not available. The server must be configured with Google OAuth credentials.",
    );
  }

  window.location.assign(url);
  return new Promise(() => {
    /* navigates away to Google */
  });
}
