import { describe, expect, it } from "vitest";
import { detectDocumentRequest } from "./documentDetector.js";

describe("documentDetector", () => {
  it("detects PDF requests", () => {
    const result = detectDocumentRequest("Create a PDF title page for Braunicles");
    expect(result?.docType).toBe("pdf");
  });

  it("detects Google Doc requests", () => {
    const result = detectDocumentRequest("Create a Google Doc with meeting notes from today");
    expect(result?.docType).toBe("doc");
  });

  it("detects slides requests", () => {
    const result = detectDocumentRequest("Generate a slide deck for our product launch");
    expect(result?.docType).toBe("slides");
  });

  it("detects spreadsheet requests", () => {
    const result = detectDocumentRequest("Create a Google Sheet budget table for Q1");
    expect(result?.docType).toBe("sheet");
  });

  it("detects markdown requests", () => {
    const result = detectDocumentRequest("Write a markdown readme for the API");
    expect(result?.docType).toBe("markdown");
  });

  it("detects PowerPoint-style requests", () => {
    expect(detectDocumentRequest("Make a PowerPoint about Q3 results")?.docType).toBe("slides");
    expect(detectDocumentRequest("Create a ppt for the investor meeting")?.docType).toBe("slides");
  });

  it("detects Word-style doc requests as docx", () => {
    expect(detectDocumentRequest("Write a Word document for the proposal")?.docType).toBe("docx");
  });

  it("detects Google Doc requests as doc", () => {
    expect(detectDocumentRequest("Create a Google Doc with meeting notes")?.docType).toBe("doc");
  });

  it("ignores non-document prompts", () => {
    expect(detectDocumentRequest("What is the weather today?")).toBeNull();
    expect(detectDocumentRequest("Summarize this paragraph")).toBeNull();
  });
});
