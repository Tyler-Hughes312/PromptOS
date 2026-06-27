import { describe, expect, it } from "vitest";
import { detectBotBlock, extractUrl, searchUrl } from "./browserStealth.js";

describe("browserStealth", () => {
  describe("extractUrl", () => {
    it("extracts full https URLs", () => {
      expect(extractUrl("Open https://example.com/page")).toBe("https://example.com/page");
    });

    it("builds https URL from bare domain", () => {
      expect(extractUrl("Visit news.ycombinator.com")).toBe("https://news.ycombinator.com");
    });

    it("returns null for plain search text", () => {
      expect(extractUrl("research competitor pricing")).toBeNull();
    });
  });

  describe("searchUrl", () => {
    it("uses DuckDuckGo HTML search instead of Google", () => {
      const url = searchUrl("prompt engineering tips");
      expect(url).toContain("duckduckgo.com");
      expect(url).not.toContain("google.com");
      expect(url).toContain(encodeURIComponent("prompt engineering tips"));
    });
  });

  describe("detectBotBlock", () => {
    it("detects CAPTCHA pages", () => {
      expect(detectBotBlock("Please verify you are human to continue")).toMatch(/CAPTCHA/i);
    });

    it("detects unusual traffic messages", () => {
      expect(detectBotBlock("Our systems have detected unusual traffic from your network")).toMatch(/blocked/i);
    });

    it("returns null for normal page text", () => {
      expect(detectBotBlock("Welcome to Example Corp — product docs and pricing")).toBeNull();
    });
  });
});
