import { Document, Packer, Paragraph, TextRun } from "docx";

export interface DocxPayload {
  title: string;
  content: string;
}

export function docxFilenameFromTitle(title: string): string {
  const base = title.replace(/[^\w\s-]/g, "").trim().replace(/\s+/g, "_") || "document";
  return base.endsWith(".docx") ? base : `${base}.docx`;
}

export async function buildDocxFromPayload(payload: DocxPayload): Promise<Buffer> {
  const paragraphs = payload.content
    .split(/\n{2,}|\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map(
      (line) =>
        new Paragraph({
          children: [new TextRun(line)],
          spacing: { after: 200 },
        }),
    );

  if (paragraphs.length === 0) {
    paragraphs.push(new Paragraph({ children: [new TextRun(payload.title)] }));
  }

  const doc = new Document({
    sections: [
      {
        properties: {},
        children: [
          new Paragraph({
            children: [new TextRun({ text: payload.title, bold: true, size: 32 })],
            spacing: { after: 400 },
          }),
          ...paragraphs,
        ],
      },
    ],
  });

  return Packer.toBuffer(doc);
}
