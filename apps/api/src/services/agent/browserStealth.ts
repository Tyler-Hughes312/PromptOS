import type { Page } from "puppeteer";

const USER_AGENT =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36";

export const BROWSER_LAUNCH_ARGS = [
  "--no-sandbox",
  "--disable-setuid-sandbox",
  "--disable-dev-shm-usage",
  "--disable-blink-features=AutomationControlled",
  "--disable-infobars",
  "--window-size=1280,800",
];

export async function applyStealth(page: Page): Promise<void> {
  await page.setUserAgent(USER_AGENT);
  await page.setViewport({ width: 1280, height: 800, deviceScaleFactor: 1 });
  await page.setExtraHTTPHeaders({
    "Accept-Language": "en-US,en;q=0.9",
  });

  await page.evaluateOnNewDocument(() => {
    Object.defineProperty(navigator, "webdriver", { get: () => undefined });
  });
}

const BOT_BLOCK_PATTERNS = [
  "unusual traffic",
  "captcha",
  "verify you are human",
  "verify you're a human",
  "not a robot",
  "automated queries",
  "enable javascript",
  "access denied",
  "cf-browser-verification",
  "challenge-platform",
];

export function detectBotBlock(pageText: string): string | null {
  const lower = pageText.toLowerCase();
  if (BOT_BLOCK_PATTERNS.some((p) => lower.includes(p))) {
    return "This site blocked automated browsing (CAPTCHA or bot check). Open the URL manually, or rephrase the goal for chat/AI search instead.";
  }
  return null;
}

export function extractUrl(text: string): string | null {
  const match = text.match(/https?:\/\/[^\s)\]"']+/i);
  if (match) return match[0];

  const domain = text.match(/\b([a-z0-9-]+\.)+[a-z]{2,}(?:\/[^\s]*)?\b/i);
  if (domain) return `https://${domain[0].replace(/^https?:\/\//, "")}`;

  return null;
}

export function searchUrl(query: string): string {
  return `https://html.duckduckgo.com/html/?q=${encodeURIComponent(query)}`;
}
