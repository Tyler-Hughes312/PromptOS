import type { ToolId } from "@promptos/shared";

/** CDN brand marks that render reliably on react-native-web (unlike @lobehub/icons-rn SVGs). */
export const TOOL_BRAND_LOGOS: Partial<Record<ToolId, { uri: string; backgroundColor: string }>> = {
  openai: { uri: "https://cdn.simpleicons.org/openai/412991", backgroundColor: "rgba(65,41,145,0.12)" },
  anthropic: { uri: "https://cdn.simpleicons.org/anthropic/CC9B7A", backgroundColor: "rgba(204,155,122,0.12)" },
  gemini: { uri: "https://cdn.simpleicons.org/googlegemini/8E75B2", backgroundColor: "rgba(142,117,178,0.12)" },
  perplexity: { uri: "https://cdn.simpleicons.org/perplexity/1FB8CD", backgroundColor: "rgba(31,184,205,0.12)" },
  groq: { uri: "https://cdn.simpleicons.org/groq/F55036", backgroundColor: "rgba(245,80,54,0.12)" },
  mistral: { uri: "https://cdn.simpleicons.org/mistralai/FF7000", backgroundColor: "rgba(255,112,0,0.12)" },
  xai: { uri: "https://cdn.simpleicons.org/x/FFFFFF", backgroundColor: "rgba(255,255,255,0.08)" },
};

export const GOOGLE_WORKSPACE_LOGO = {
  uri: "https://cdn.simpleicons.org/google/4285F4",
  backgroundColor: "rgba(66,133,244,0.12)",
};
