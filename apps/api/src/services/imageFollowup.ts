import type { Message } from "@promptos/shared";

const IMAGE_FOLLOWUP_PATTERN =
  /\b(that|the|this)\s+(image|picture|photo|illustration|artwork)\b|\byou (made|generated|created|drew)\b|\bdescribe (it|that|the image|the picture)\b|\bwhat('s| is) in (it|that|the image|the picture)\b/i;

export function isImageFollowUpPrompt(prompt: string): boolean {
  return IMAGE_FOLLOWUP_PATTERN.test(prompt);
}

export function historyHasGeneratedImage(conversationHistory?: Message[]): boolean {
  if (!conversationHistory?.length) return false;
  return conversationHistory.some(
    (m) =>
      m.role === "assistant" &&
      (m.content.includes("[Assistant generated an image]") ||
        /\bgenerated an image\b/i.test(m.content)),
  );
}

export function classifyFollowUpContext(
  prompt: string,
  conversationHistory?: Message[],
): { isFollowUp: boolean; recentImageInHistory: boolean } {
  const recentImageInHistory = historyHasGeneratedImage(conversationHistory);
  const isFollowUp = isImageFollowUpPrompt(prompt) && recentImageInHistory;
  return { isFollowUp, recentImageInHistory };
}
