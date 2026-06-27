import type { ChatMessage, PromptAttachment } from "@promptos/shared";

const IMAGE_FOLLOWUP_PATTERN =
  /\b(that|the|this)\s+(image|picture|photo|illustration|artwork)\b|\byou (made|generated|created|drew)\b|\bdescribe (it|that|the image|the picture)\b|\bwhat('s| is) in (it|that|the image|the picture)\b/i;

export function messageContentForHistory(message: ChatMessage): string {
  if (message.imageUri && !message.content.trim()) {
    return "[Assistant generated an image]";
  }
  if (message.imageUri && message.content.trim()) {
    return `${message.content}\n[Assistant generated an image]`;
  }
  return message.content;
}

export function buildConversationHistory(messages: ChatMessage[]): Array<{ role: string; content: string }> {
  return messages.map((m) => ({
    role: m.role,
    content: messageContentForHistory(m),
  }));
}

export function isImageFollowUpPrompt(prompt: string): boolean {
  return IMAGE_FOLLOWUP_PATTERN.test(prompt);
}

export function findRecentGeneratedImage(messages: ChatMessage[]): { mimeType: string; data: string } | null {
  for (let i = messages.length - 1; i >= 0; i--) {
    const msg = messages[i];
    if (msg?.role === "assistant" && msg.imageUri?.startsWith("data:")) {
      const match = /^data:([^;]+);base64,(.+)$/.exec(msg.imageUri);
      if (match?.[1] && match[2]) {
        return {
          mimeType: match[1],
          data: match[2],
        };
      }
    }
  }
  return null;
}

export function resolveFollowUpAttachments(
  prompt: string,
  messages: ChatMessage[],
  pending: PromptAttachment[] | undefined,
): PromptAttachment[] | undefined {
  if (pending && pending.length > 0) return pending;
  if (!isImageFollowUpPrompt(prompt)) return pending;

  const prior = findRecentGeneratedImage(messages);
  if (!prior) return pending;

  const mimeType = prior.mimeType as PromptAttachment["mimeType"];
  if (!["image/jpeg", "image/png", "image/webp", "image/gif"].includes(mimeType)) {
    return pending;
  }

  return [{ mimeType, data: prior.data }];
}
