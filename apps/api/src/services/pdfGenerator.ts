import { PDFDocument, rgb, StandardFonts } from "pdf-lib";

export interface PdfPayload {
  title: string;
  subtitle?: string;
  author?: string;
  body?: string;
}

const PAGE_WIDTH = 612;
const PAGE_HEIGHT = 792;
const MARGIN = 54;

function sanitizeFilename(title: string): string {
  const base = title.replace(/[^\w\s-]/g, "").trim().replace(/\s+/g, "_") || "document";
  return base.endsWith(".pdf") ? base : `${base}.pdf`;
}

export function pdfFilenameFromTitle(title: string): string {
  return sanitizeFilename(title);
}

export async function buildPdfFromPayload(payload: PdfPayload): Promise<Buffer> {
  const pdfDoc = await PDFDocument.create();
  const titleFont = await pdfDoc.embedFont(StandardFonts.TimesRomanBoldItalic);
  const subtitleFont = await pdfDoc.embedFont(StandardFonts.TimesRomanItalic);
  const bodyFont = await pdfDoc.embedFont(StandardFonts.TimesRoman);
  const bodyBold = await pdfDoc.embedFont(StandardFonts.TimesRomanBold);

  const cream = rgb(0.98, 0.96, 0.93);
  const ink = rgb(0.2, 0.15, 0.1);
  const muted = rgb(0.35, 0.28, 0.2);
  const border = rgb(0.4, 0.3, 0.2);

  const titlePage = pdfDoc.addPage([PAGE_WIDTH, PAGE_HEIGHT]);

  titlePage.drawRectangle({
    x: 0,
    y: 0,
    width: PAGE_WIDTH,
    height: PAGE_HEIGHT,
    color: cream,
  });

  titlePage.drawRectangle({
    x: MARGIN,
    y: MARGIN,
    width: PAGE_WIDTH - MARGIN * 2,
    height: PAGE_HEIGHT - MARGIN * 2,
    borderColor: border,
    borderWidth: 2,
  });

  titlePage.drawRectangle({
    x: MARGIN + 10,
    y: MARGIN + 10,
    width: PAGE_WIDTH - (MARGIN + 10) * 2,
    height: PAGE_HEIGHT - (MARGIN + 10) * 2,
    borderColor: border,
    borderWidth: 1,
  });

  const titleSize = Math.min(56, Math.max(32, 420 / Math.max(payload.title.length, 4)));
  const titleWidth = titleFont.widthOfTextAtSize(payload.title, titleSize);
  const titleY = PAGE_HEIGHT / 2 + 40;

  titlePage.drawText(payload.title, {
    x: (PAGE_WIDTH - titleWidth) / 2,
    y: titleY,
    size: titleSize,
    font: titleFont,
    color: ink,
  });

  const lineY = titleY - 28;
  titlePage.drawLine({
    start: { x: PAGE_WIDTH / 2 - 120, y: lineY },
    end: { x: PAGE_WIDTH / 2 + 120, y: lineY },
    thickness: 1.5,
    color: border,
  });

  if (payload.subtitle?.trim()) {
    const subSize = 22;
    const subWidth = subtitleFont.widthOfTextAtSize(payload.subtitle, subSize);
    titlePage.drawText(payload.subtitle, {
      x: (PAGE_WIDTH - subWidth) / 2,
      y: lineY - 36,
      size: subSize,
      font: subtitleFont,
      color: muted,
    });
  }

  if (payload.author?.trim()) {
    const authorSize = 14;
    const authorText = payload.author;
    const authorWidth = bodyFont.widthOfTextAtSize(authorText, authorSize);
    titlePage.drawText(authorText, {
      x: (PAGE_WIDTH - authorWidth) / 2,
      y: MARGIN + 48,
      size: authorSize,
      font: bodyFont,
      color: muted,
    });
  }

  const body = payload.body?.trim();
  if (body) {
    let page = pdfDoc.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
    page.drawRectangle({
      x: 0,
      y: 0,
      width: PAGE_WIDTH,
      height: PAGE_HEIGHT,
      color: rgb(1, 1, 1),
    });

    const lines = wrapText(body, bodyFont, 11, PAGE_WIDTH - MARGIN * 2);
    let y = PAGE_HEIGHT - MARGIN - 20;

    page.drawText(payload.title, {
      x: MARGIN,
      y,
      size: 16,
      font: bodyBold,
      color: ink,
    });
    y -= 28;

    for (const line of lines) {
      if (y < MARGIN) {
        page = pdfDoc.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
        y = PAGE_HEIGHT - MARGIN;
      }
      page.drawText(line, { x: MARGIN, y, size: 11, font: bodyFont, color: ink });
      y -= 14;
    }
  }

  const bytes = await pdfDoc.save();
  return Buffer.from(bytes);
}

function wrapText(text: string, font: Awaited<ReturnType<PDFDocument["embedFont"]>>, size: number, maxWidth: number): string[] {
  const paragraphs = text.split(/\n+/);
  const lines: string[] = [];

  for (const paragraph of paragraphs) {
    const words = paragraph.trim().split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      lines.push("");
      continue;
    }

    let current = words[0] ?? "";
    for (let i = 1; i < words.length; i++) {
      const word = words[i] ?? "";
      const candidate = `${current} ${word}`;
      if (font.widthOfTextAtSize(candidate, size) <= maxWidth) {
        current = candidate;
      } else {
        lines.push(current);
        current = word;
      }
    }
    lines.push(current);
  }

  return lines;
}
