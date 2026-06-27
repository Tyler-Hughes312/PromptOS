import type { AgentStep } from "@promptos/shared";
import { describe, expect, it } from "vitest";
import { buildBrowserAction } from "./toolCaller.js";

function step(action: AgentStep["action"], description: string): AgentStep {
  return {
    stepId: "1",
    action,
    description,
    tool: "anthropic",
    requiresConfirmation: false,
    status: "pending",
  };
}

describe("buildBrowserAction", () => {
  it("navigates when description contains a URL", () => {
    const action = buildBrowserAction(step("browse", "Go to https://example.com"), "research example");
    expect(action).toEqual({ type: "navigate", params: { url: "https://example.com" } });
  });

  it("searches with step description when no URL is present", () => {
    const action = buildBrowserAction(step("browse", "competitor pricing 2025"), "market research");
    expect(action).toEqual({ type: "search", params: { query: "competitor pricing 2025" } });
  });

  it("does not map browse steps to Google search URLs", () => {
    const action = buildBrowserAction(step("browse", "latest AI news"), "goal");
    expect(action.type).toBe("search");
    expect(action.params.query).toBe("latest AI news");
  });

  it("maps extract to page extract action", () => {
    const action = buildBrowserAction(step("extract", "main article text"), "goal");
    expect(action).toEqual({ type: "extract", params: {} });
  });

  it("maps navigate with URL to navigate action", () => {
    const action = buildBrowserAction(step("navigate", "https://opentable.com"), "book dinner");
    expect(action).toEqual({ type: "navigate", params: { url: "https://opentable.com" } });
  });

  it("maps fill_form with metadata fields to type_in", () => {
    const formStep: AgentStep = {
      ...step("fill_form", "guest info"),
      metadata: {
        fields: [{ selector: "input[name=email]", value: "test@example.com", label: "Email" }],
      },
    };
    const action = buildBrowserAction(formStep, "book");
    expect(action).toEqual({
      type: "type_in",
      params: { selector: "input[name=email]", value: "test@example.com" },
    });
  });
});
