import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";

vi.mock("expo-constants", () => ({
  default: {
    expoConfig: { hostUri: "192.168.1.10:8081" },
  },
}));

vi.mock("react-native", () => ({
  Platform: { OS: "ios" },
}));

describe("getApiUrl", () => {
  beforeEach(() => {
    vi.resetModules();
    delete process.env.EXPO_PUBLIC_API_URL;
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("prefers expo dev host on native when available", async () => {
    vi.stubEnv("EXPO_PUBLIC_API_URL", "http://localhost:3001");
    const { getApiUrl } = await import("./apiUrl");
    expect(getApiUrl()).toBe("http://192.168.1.10:3001");
  });

  it("falls back to localhost on native when env unset", async () => {
    const { getApiUrl } = await import("./apiUrl");
    expect(getApiUrl()).toContain("3001");
  });
});

describe("authHeaders shape", () => {
  it("api module exports conversation helpers", async () => {
    const api = await import("./api");
    expect(typeof api.updateConversation).toBe("function");
    expect(typeof api.getSkill).toBe("function");
    expect(typeof api.createGoogleSheet).toBe("function");
  });
});
