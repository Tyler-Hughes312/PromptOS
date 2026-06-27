import type { ToolId, WorkspaceDocType, WorkspaceLink } from "@promptos/shared";
import { completeOnce } from "./executor.js";
import {
  createGoogleDoc,
  createGoogleSlides,
  createGoogleSheet,
  isGoogleOAuthConfigured,
} from "./google/workspace.js";
import { getGoogleConnectionStatus } from "./firestore.js";
import { buildPdfFromPayload, pdfFilenameFromTitle } from "./pdfGenerator.js";
import { buildDocxFromPayload, docxFilenameFromTitle } from "./docxGenerator.js";

const GENERATORS: Record<WorkspaceDocType, string> = {
  doc: `Generate a Google Doc. Output ONLY valid JSON:
{"title":"Document title","content":"Full document text with paragraphs separated by newlines","summary":"One sentence for the user"}`,
  docx: `Generate a Word document. Output ONLY valid JSON:
{"title":"Document title","content":"Full document text with paragraphs separated by newlines","summary":"One sentence for the user"}`,
  slides: `Generate a Google Slides presentation. Output ONLY valid JSON:
{"title":"Presentation title","slides":[{"title":"Slide title","body":"Bullet points or paragraph"}],"summary":"One sentence for the user"}
Include 4-8 slides.`,
  sheet: `Generate a Google Sheets spreadsheet. Output ONLY valid JSON:
{"title":"Spreadsheet title","headers":["Col1","Col2"],"rows":[["a","b"]],"summary":"One sentence for the user"}
Include headers and at least 3 data rows.`,
  markdown: `Generate a Markdown document. Output ONLY valid JSON:
{"title":"Document title","content":"Full markdown content with headings, lists, etc.","summary":"One sentence for the user"}`,
  pdf: `Generate a PDF document spec. Output ONLY valid JSON:
{"title":"Main title on cover page","subtitle":"Optional subtitle","author":"Optional author name","body":"Optional additional pages of body text","summary":"One sentence for the user"}
Do NOT include code. Extract titles and text from the user request.`,
};

interface DocPayload {
  title: string;
  content?: string;
  subtitle?: string;
  author?: string;
  body?: string;
  slides?: Array<{ title: string; body: string }>;
  headers?: string[];
  rows?: string[][];
  summary?: string;
}

function parsePayload(raw: string): DocPayload | null {
  const match = raw.trim().match(/\{[\s\S]*\}/);
  if (!match) return null;
  try {
    const parsed = JSON.parse(match[0]) as DocPayload;
    if (!parsed.title) return null;
    return parsed;
  } catch {
    return null;
  }
}

const TYPE_LABELS: Record<WorkspaceDocType, string> = {
  doc: "Google Doc",
  docx: "Word document",
  slides: "Google Slides",
  sheet: "Google Sheet",
  markdown: "Markdown file",
  pdf: "PDF",
};

export interface DocumentGenerationResult {
  workspaceLink: WorkspaceLink;
  summary: string;
}

export async function generateDocument(
  uid: string,
  prompt: string,
  docType: WorkspaceDocType,
  toolId: ToolId,
  model: string,
  apiKey: string,
): Promise<DocumentGenerationResult> {
  const systemPrompt = GENERATORS[docType];
  const raw = await completeOnce(toolId, model, apiKey, systemPrompt, prompt);
  const payload = parsePayload(raw);

  if (!payload) {
    throw new Error(`Failed to generate ${TYPE_LABELS[docType]} content`);
  }

  const summary = payload.summary ?? `Created ${TYPE_LABELS[docType]}: ${payload.title}`;

  if (docType === "pdf") {
    const pdfBuffer = await buildPdfFromPayload({
      title: payload.title,
      subtitle: payload.subtitle,
      author: payload.author,
      body: payload.body ?? payload.content,
    });
    const base64 = pdfBuffer.toString("base64");
    const filename = pdfFilenameFromTitle(payload.title);

    return {
      workspaceLink: {
        type: "pdf",
        title: filename,
        url: `data:application/pdf;base64,${base64}`,
        content: base64,
      },
      summary: `${summary}\n\nUse **Download** or **Share** on the card below.\n\n`,
    };
  }

  if (docType === "markdown") {
    const content = payload.content ?? "";
    return {
      workspaceLink: {
        type: "markdown",
        title: payload.title,
        url: "",
        content,
      },
      summary: `${summary}\n\nUse **Download** to save the Markdown file or **Share** to copy it.\n\n`,
    };
  }

  if (docType === "docx") {
    const docxBuffer = await buildDocxFromPayload({
      title: payload.title,
      content: payload.content ?? "",
    });
    const base64 = docxBuffer.toString("base64");
    const filename = docxFilenameFromTitle(payload.title);

    return {
      workspaceLink: {
        type: "docx",
        title: filename,
        url: "",
        content: base64,
      },
      summary: `${summary}\n\nUse **Download** or **Share** on the Word document card below.\n\n`,
    };
  }

  const googleStatus = await getGoogleConnectionStatus(uid);
  if (!googleStatus.connected || googleStatus.isDevMode || !isGoogleOAuthConfigured()) {
    if (docType === "doc") {
      const docxBuffer = await buildDocxFromPayload({
        title: payload.title,
        content: payload.content ?? "",
      });
      const base64 = docxBuffer.toString("base64");
      const filename = docxFilenameFromTitle(payload.title);

      return {
        workspaceLink: {
          type: "docx",
          title: filename,
          url: "",
          content: base64,
        },
        summary: `Connect Google Workspace to create a live Google Doc. Saved as a downloadable Word file instead.\n\n${summary}\n\n`,
      };
    }

    const fallbackContent =
      docType === "slides"
        ? payload.slides?.map((s) => `# ${s.title}\n${s.body}`).join("\n\n") ?? ""
        : docType === "sheet"
          ? [
              (payload.headers ?? []).join("\t"),
              ...(payload.rows ?? []).map((r) => r.join("\t")),
            ].join("\n")
          : payload.content ?? "";

    return {
      workspaceLink: {
        type: "markdown",
        title: `${payload.title} (preview)`,
        url: "",
        content: fallbackContent,
      },
      summary: googleStatus.isDevMode || !isGoogleOAuthConfigured()
        ? `${summary}\n\nUse **Download** or **Share** on the preview card below.\n\n`
        : `Connect Google Workspace to create ${TYPE_LABELS[docType]} directly. Saved as preview instead.\n\n${summary}\n\n`,
    };
  }

  let link: WorkspaceLink;

  switch (docType) {
    case "doc":
      link = await createGoogleDoc(uid, payload.title, payload.content ?? "");
      break;
    case "slides":
      link = await createGoogleSlides(uid, payload.title, payload.slides ?? []);
      break;
    case "sheet":
      link = await createGoogleSheet(
        uid,
        payload.title,
        payload.headers ?? [],
        payload.rows ?? [],
      );
      break;
    default:
      throw new Error(`Unsupported document type: ${docType}`);
  }

  return { workspaceLink: link, summary: `${summary}\n\nUse **Open** to view in ${TYPE_LABELS[docType]}. You can also download or share from the card.\n\n` };
}
