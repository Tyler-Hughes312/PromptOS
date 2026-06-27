import Constants from "expo-constants";
import { Platform } from "react-native";

const API_PORT = 3001;

function parseHostFromUri(uri?: string | null): string | null {
  if (!uri) return null;
  const trimmed = uri.trim();
  if (!trimmed) return null;

  if (trimmed.includes("://")) {
    try {
      return new URL(trimmed).hostname || null;
    } catch {
      // fall through
    }
  }

  return trimmed.split(":")[0] ?? null;
}

/** Hostname of the Metro / Expo dev machine (same network path the phone already uses). */
export function getExpoDevHost(): string | null {
  const hostUri =
    Constants.expoConfig?.hostUri ??
    (Constants.expoGoConfig as { hostUri?: string } | null)?.hostUri ??
    null;

  const fromHostUri = parseHostFromUri(hostUri);
  if (fromHostUri && fromHostUri !== "localhost" && fromHostUri !== "127.0.0.1") {
    return fromHostUri;
  }

  const fromExperience = parseHostFromUri(Constants.experienceUrl);
  if (fromExperience && fromExperience !== "localhost" && fromExperience !== "127.0.0.1") {
    return fromExperience;
  }

  const fromLinking = parseHostFromUri(Constants.linkingUri);
  if (fromLinking && fromLinking !== "localhost" && fromLinking !== "127.0.0.1") {
    return fromLinking;
  }

  return null;
}

export function isExpoGoClient(): boolean {
  return Constants.appOwnership === "expo";
}

function isLoopbackUrl(url: string): boolean {
  return /localhost|127\.0\.0\.1/.test(url);
}

/** Resolve the PromptOS API base URL for the current runtime. */
export function getApiUrl(): string {
  const configured = process.env.EXPO_PUBLIC_API_URL ?? `http://localhost:${API_PORT}`;

  if (Platform.OS === "web") {
    if (typeof window !== "undefined") {
      // Metro serves the web app (e.g. :8081); API always listens on :3001 on the same machine.
      if (__DEV__ || isLoopbackUrl(configured)) {
        return `http://${window.location.hostname}:${API_PORT}`;
      }
    }
    return configured;
  }

  const expoHost = getExpoDevHost();
  if (expoHost) {
    return `http://${expoHost}:${API_PORT}`;
  }

  if (isLoopbackUrl(configured)) {
    return configured;
  }

  return configured;
}

export function getApiUrlHint(): string {
  const url = getApiUrl();
  if (isExpoGoClient()) {
    const host = getExpoDevHost();
    if (host) {
      return `Expo Go → ${url} (via dev server ${host})`;
    }
    return `Expo Go → ${url}. Start with: pnpm dev:expo-go`;
  }
  return url;
}
