import { describe, expect, it } from "vitest";
import { buildDocxFromPayload, docxFilenameFromTitle } from "./docxGenerator.js";

describe("docxGenerator", () => {
  it("produces a non-empty docx buffer", async () => {
    const buffer = await buildDocxFromPayload({
      title: "Palm Trees",
      content: "Palm trees are iconic tropical plants.\n\nThey provide shade and coconuts.",
    });
    expect(buffer.length).toBeGreaterThan(100);
    expect(buffer.subarray(0, 2).toString()).toBe("PK");
  });

  it("sanitizes filenames", () => {
    expect(docxFilenameFromTitle("Palm Trees Overview")).toBe("Palm_Trees_Overview.docx");
  });
});
