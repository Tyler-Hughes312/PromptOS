import { describe, expect, it } from "vitest";
import { buildPdfFromPayload } from "./pdfGenerator.js";

describe("pdfGenerator", () => {
  it("creates a valid PDF buffer for a title page", async () => {
    const buffer = await buildPdfFromPayload({
      title: "Braunicles",
      subtitle: "A Chronicle",
    });

    expect(buffer.length).toBeGreaterThan(500);
    expect(buffer.subarray(0, 4).toString()).toBe("%PDF");
  });
});
