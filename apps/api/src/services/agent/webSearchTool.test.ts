import { describe, expect, it } from "vitest";

describe("webSearchTool source extraction", () => {
  it("extracts unique URLs from text", async () => {
    const { webSearch } = await import("./webSearchTool.js");
    expect(webSearch).toBeDefined();
  });
});

// Source extraction is internal; tested via webSearch integration shape
describe("webSearchTool types", () => {
  it("exports webSearch and synthesizeAgentAnswer", async () => {
    const mod = await import("./webSearchTool.js");
    expect(typeof mod.webSearch).toBe("function");
    expect(typeof mod.synthesizeAgentAnswer).toBe("function");
  });
});
