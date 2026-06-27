import puppeteer, { type Browser, type Page } from "puppeteer";
import {
  applyStealth,
  BROWSER_LAUNCH_ARGS,
  detectBotBlock,
  extractUrl,
  searchUrl,
} from "./browserStealth.js";

export interface BrowserAction {
  type:
    | "navigate"
    | "extract"
    | "click"
    | "fill"
    | "type_in"
    | "select"
    | "wait_for"
    | "get_interactives"
    | "screenshot"
    | "scroll"
    | "search";
  params: Record<string, string>;
}

export interface BrowserResult {
  success: boolean;
  data?: string;
  screenshot?: string;
  error?: string;
  blocked?: boolean;
}

export interface InteractiveElement {
  tag: string;
  selector: string;
  label: string;
  type?: string;
}

const sessions = new Map<string, { browser: Browser; page: Page; lastActive: number }>();

export async function readPageContext(page: Page): Promise<{ text: string; screenshot: string }> {
  const text = await page.evaluate(() => document.body.innerText.slice(0, 5000));
  const screenshot = (await page.screenshot({ encoding: "base64" })) as string;
  return { text, screenshot };
}

export async function getInteractiveElements(page: Page): Promise<InteractiveElement[]> {
  return page.evaluate(() => {
    const elements: InteractiveElement[] = [];
    const seen = new Set<string>();

    function addEl(el: Element, selector: string, label: string) {
      if (seen.has(selector)) return;
      seen.add(selector);
      elements.push({
        tag: el.tagName.toLowerCase(),
        selector,
        label: label.slice(0, 80),
        type: el instanceof HTMLInputElement ? el.type : undefined,
      });
    }

    document.querySelectorAll("input, textarea, select, button, a[href]").forEach((el, idx) => {
      const id = el.id ? `#${el.id}` : "";
      const name = el.getAttribute("name") ? `[name="${el.getAttribute("name")}"]` : "";
      const selector = id || name || `${el.tagName.toLowerCase()}:nth-of-type(${idx + 1})`;
      const label =
        el.getAttribute("aria-label") ??
        el.getAttribute("placeholder") ??
        el.textContent?.trim() ??
        el.getAttribute("name") ??
        selector;
      addEl(el, selector, label);
    });

    return elements.slice(0, 50);
  });
}

function blockedResult(message: string, screenshot?: string): BrowserResult {
  return { success: false, blocked: true, error: message, screenshot, data: message };
}

export async function getOrCreateSession(sessionId: string): Promise<Page> {
  const existing = sessions.get(sessionId);
  if (existing) {
    existing.lastActive = Date.now();
    return existing.page;
  }

  const browser = await puppeteer.launch({
    headless: true,
    args: BROWSER_LAUNCH_ARGS,
  });
  const page = await browser.newPage();
  await applyStealth(page);
  sessions.set(sessionId, { browser, page, lastActive: Date.now() });
  return page;
}

export async function executeBrowserAction(
  sessionId: string,
  action: BrowserAction,
): Promise<BrowserResult> {
  try {
    const page = await getOrCreateSession(sessionId);

    switch (action.type) {
      case "navigate": {
        const raw = action.params.url ?? action.params.query ?? "";
        const url = extractUrl(raw) ?? (raw.trim() ? searchUrl(raw) : "https://example.com");
        await page.goto(url, { waitUntil: "domcontentloaded", timeout: 45000 });
        const { text, screenshot } = await readPageContext(page);
        const block = detectBotBlock(text);
        if (block) return blockedResult(block, screenshot);
        return { success: true, data: text.slice(0, 3000) || `Opened ${url}`, screenshot };
      }
      case "extract": {
        const text = await page.evaluate(() => document.body.innerText.slice(0, 5000));
        const block = detectBotBlock(text);
        if (block) return blockedResult(block);
        return { success: true, data: text };
      }
      case "get_interactives": {
        const interactives = await getInteractiveElements(page);
        return { success: true, data: JSON.stringify(interactives.slice(0, 30)) };
      }
      case "screenshot": {
        const screenshot = (await page.screenshot({ encoding: "base64" })) as string;
        return { success: true, screenshot };
      }
      case "search": {
        const query = action.params.query ?? action.params.url ?? "";
        const url = searchUrl(query);
        await page.goto(url, { waitUntil: "domcontentloaded", timeout: 45000 });
        const { text, screenshot } = await readPageContext(page);
        const block = detectBotBlock(text);
        if (block) return blockedResult(block, screenshot);
        return { success: true, data: text.slice(0, 3000), screenshot };
      }
      case "scroll": {
        await page.evaluate(
          (dir) => window.scrollBy(0, dir === "up" ? -500 : 500),
          action.params.direction ?? "down",
        );
        const screenshot = (await page.screenshot({ encoding: "base64" })) as string;
        return { success: true, screenshot };
      }
      case "fill":
      case "type_in": {
        const selector = action.params.selector ?? "input";
        const value = action.params.value ?? "";
        await page.waitForSelector(selector, { timeout: 8000 }).catch(() => {});
        await page.click(selector, { clickCount: 3 }).catch(() => {});
        await page.keyboard.press("Backspace").catch(() => {});
        await page.type(selector, value, { delay: 30 });
        const screenshot = (await page.screenshot({ encoding: "base64" })) as string;
        return { success: true, data: `Filled ${selector}`, screenshot };
      }
      case "select": {
        const selector = action.params.selector ?? "select";
        await page.select(selector, action.params.value ?? "");
        const screenshot = (await page.screenshot({ encoding: "base64" })) as string;
        return { success: true, data: `Selected ${action.params.value} in ${selector}`, screenshot };
      }
      case "wait_for": {
        const selector = action.params.selector;
        if (selector) {
          await page.waitForSelector(selector, { timeout: 10000 }).catch(() => {});
        } else {
          await page.waitForNetworkIdle({ idleTime: 500, timeout: 10000 }).catch(() => {});
        }
        const screenshot = (await page.screenshot({ encoding: "base64" })) as string;
        return { success: true, screenshot };
      }
      case "click": {
        const selector = action.params.selector ?? "a";
        await page.waitForSelector(selector, { timeout: 8000 }).catch(() => {});
        await page.click(selector);
        await page.waitForNetworkIdle({ idleTime: 500, timeout: 10000 }).catch(() => {});
        const { text, screenshot } = await readPageContext(page);
        const block = detectBotBlock(text);
        if (block) return blockedResult(block, screenshot);
        return { success: true, data: text.slice(0, 1500), screenshot };
      }
      default:
        return { success: false, error: `Unknown action: ${action.type}` };
    }
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : String(err) };
  }
}

export async function closeSession(sessionId: string): Promise<void> {
  const session = sessions.get(sessionId);
  if (session) {
    await session.browser.close();
    sessions.delete(sessionId);
  }
}

setInterval(() => {
  const now = Date.now();
  for (const [id, session] of sessions) {
    if (now - session.lastActive > 5 * 60 * 1000) {
      session.browser.close().catch(() => {});
      sessions.delete(id);
    }
  }
}, 60_000);
