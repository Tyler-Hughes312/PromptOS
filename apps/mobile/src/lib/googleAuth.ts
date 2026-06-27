import * as WebBrowser from "expo-web-browser";
import * as AuthSession from "expo-auth-session";
import * as Google from "expo-auth-session/providers/google";
import { GoogleAuthProvider, signInWithCredential, type User } from "firebase/auth";
import { getFirebaseAuth } from "./firebase";

WebBrowser.maybeCompleteAuthSession();

const GOOGLE_REDIRECT = AuthSession.makeRedirectUri({ scheme: "promptos", path: "google-oauth" });

export async function tryCompleteGoogleOAuthFromUrl(
  _connectWithCode?: (code: string, redirectUri: string) => Promise<{ email: string }>,
): Promise<{ email: string } | null> {
  return null;
}

export function getGoogleOAuthRedirectUri(): string {
  return GOOGLE_REDIRECT;
}

export async function signInWithGoogleIdToken(idToken: string): Promise<User> {
  const credential = GoogleAuthProvider.credential(idToken);
  const result = await signInWithCredential(getFirebaseAuth(), credential);
  return result.user;
}

export function useGoogleAuthRequest() {
  const webClientId = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;
  const [request, response, promptAsync] = Google.useIdTokenAuthRequest({
    clientId: webClientId ?? "placeholder",
    iosClientId: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID,
    androidClientId: process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID,
  });

  return {
    request: webClientId ? request : null,
    response,
    promptAsync,
    isConfigured: Boolean(webClientId),
  };
}

export async function connectGoogleWorkspace(
  getAuthUrl: (redirectUri: string) => Promise<{ url: string | null; devMode?: boolean; message?: string }>,
  connectWithCode: (code: string, redirectUri: string) => Promise<{ email: string }>,
  connectDev?: () => Promise<{ email: string }>,
): Promise<{ email: string }> {
  const redirectUri = getGoogleOAuthRedirectUri();
  const { url, message } = await getAuthUrl(redirectUri);

  if (!url) {
    if (connectDev && __DEV__) {
      return connectDev();
    }
    throw new Error(
      message ??
        "Google Workspace is not available. The server must be configured with Google OAuth credentials.",
    );
  }

  const result = await WebBrowser.openAuthSessionAsync(url, redirectUri);
  if (result.type !== "success" || !result.url) {
    throw new Error("Google authorization was cancelled");
  }

  const parsed = new URL(result.url);
  const code = parsed.searchParams.get("code");
  if (!code) {
    throw new Error("No authorization code returned from Google");
  }

  return connectWithCode(code, redirectUri);
}
