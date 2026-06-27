import type { WorkspaceDocType } from "@promptos/shared";

export interface DocumentRequest {
  docType: WorkspaceDocType;
  confidence: number;
}

interface DocPattern {
  type: WorkspaceDocType;
  keywords: string[];
  weight: number;
}

const DOC_PATTERNS: DocPattern[] = [
  {
    type: "pdf",
    keywords: [
      "pdf",
      ".pdf",
      "portable document",
      "title page",
      "export as pdf",
      "save as pdf",
    ],
    weight: 1.9,
  },
  {
    type: "slides",
    keywords: [
      "slide deck",
      "slides",
      "presentation",
      "powerpoint",
      "power point",
      "ppt",
      "pptx",
      "keynote",
      "pitch deck",
      "google slides",
      "create a deck",
      "make a deck",
      "make slides",
    ],
    weight: 1.5,
  },
  {
    type: "sheet",
    keywords: [
      "spreadsheet",
      "google sheet",
      "google sheets",
      "excel",
      "create a sheet",
      "budget table",
      "data table",
    ],
    weight: 1.4,
  },
  {
    type: "markdown",
    keywords: [
      "markdown",
      "markdown file",
      ".md file",
      "readme",
      "export as markdown",
      "md document",
    ],
    weight: 1.3,
  },
  {
    type: "docx",
    keywords: [
      "word doc",
      "word document",
      "microsoft word",
      ".docx",
      ".doc",
      "word file",
      "create a word",
      "make a word",
    ],
    weight: 1.6,
  },
  {
    type: "doc",
    keywords: [
      "google doc",
      "google docs",
      "create a doc",
      "write a document",
      "meeting notes",
      "create a document",
      "report doc",
      "make a doc",
    ],
    weight: 1.2,
  },
];

const CREATE_SIGNALS = [
  "create",
  "generate",
  "make",
  "write",
  "draft",
  "build",
  "prepare",
  "export",
];

export function detectDocumentRequest(prompt: string): DocumentRequest | null {
  const lower = prompt.toLowerCase();
  const hasCreateSignal = CREATE_SIGNALS.some((s) => lower.includes(s));
  if (!hasCreateSignal) return null;

  let bestType: WorkspaceDocType | null = null;
  let bestScore = 0;

  for (const pattern of DOC_PATTERNS) {
    let score = 0;
    for (const kw of pattern.keywords) {
      if (lower.includes(kw)) score += pattern.weight;
    }
    if (score > bestScore) {
      bestScore = score;
      bestType = pattern.type;
    }
  }

  if (!bestType || bestScore < 1.0) return null;

  return {
    docType: bestType,
    confidence: Math.min(0.95, bestScore / 3),
  };
}
