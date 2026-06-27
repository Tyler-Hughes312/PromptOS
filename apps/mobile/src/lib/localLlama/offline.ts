import AsyncStorage from "@react-native-async-storage/async-storage";
import type { LocalExecutePayload, Message } from "@promptos/shared";
import { getStoredModelId } from "./engine";

export const OFFLINE_LOCAL_KEY = "@promptos/offline_local_enabled";

const OFFLINE_SYSTEM_PROMPT =
  "Be helpful, friendly, and concise. Format responses in Markdown with blank lines between paragraphs.";

export async function getOfflineLocalEnabled(): Promise<boolean> {
  const stored = await AsyncStorage.getItem(OFFLINE_LOCAL_KEY);
  return stored === "true";
}

export async function setOfflineLocalEnabled(enabled: boolean): Promise<void> {
  await AsyncStorage.setItem(OFFLINE_LOCAL_KEY, enabled ? "true" : "false");
}

export async function buildOfflineExecutePayload(input: {
  userPrompt: string;
  conversationHistory: Array<{ role: string; content: string }>;
  conversationId?: string | null;
  userSystemInstructions?: string;
}): Promise<LocalExecutePayload> {
  const modelId = await getStoredModelId();
  let systemPrompt = OFFLINE_SYSTEM_PROMPT;
  if (input.userSystemInstructions?.trim()) {
    systemPrompt = `${input.userSystemInstructions.trim()}\n\n${systemPrompt}`;
  }
  return {
    model: modelId,
    systemPrompt,
    userPrompt: input.userPrompt,
    conversationHistory: input.conversationHistory as Message[],
    conversationId: input.conversationId ?? undefined,
  };
}
