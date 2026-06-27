import type { WorkspaceLink } from "@promptos/shared";

export function isPdfWorkspaceLink(link: WorkspaceLink): boolean {
  return link.type === "pdf";
}

export function isDocxWorkspaceLink(link: WorkspaceLink): boolean {
  return link.type === "docx";
}

export function getPdfBase64(link: WorkspaceLink): string | null {
  if (link.type !== "pdf") return null;
  if (link.content?.trim()) return link.content;
  const prefix = "data:application/pdf;base64,";
  if (link.url.startsWith(prefix)) return link.url.slice(prefix.length);
  return null;
}

export function getDocxBase64(link: WorkspaceLink): string | null {
  if (link.type !== "docx") return null;
  if (link.content?.trim()) return link.content;
  return null;
}

/** Links that cannot be opened in a browser on mobile (dev stubs, inline text previews). */
export function isInlineWorkspaceLink(link: WorkspaceLink): boolean {
  if (isPdfWorkspaceLink(link)) return true;
  if (isDocxWorkspaceLink(link)) return true;
  if (link.type === "markdown" && link.content?.trim()) return true;
  if (link.url.startsWith("data:")) return true;
  if (/\/d\/dev-/.test(link.url)) return true;
  return false;
}

export function workspaceLinkShareText(link: WorkspaceLink): string {
  if (isPdfWorkspaceLink(link)) return link.title;
  if (link.content?.trim()) return link.content;
  if (link.url.startsWith("data:")) {
    try {
      const encoded = link.url.split(",")[1];
      if (encoded) return decodeURIComponent(encoded);
    } catch {
      // fall through
    }
  }
  return link.url;
}
