import { useAgentMissionStore } from "@/src/stores/agentMissionStore";
import { usePromptStore } from "@/src/stores";
import type { ShellTab } from "@/src/stores/shellStore";
import { Alert } from "react-native";

type ShellNavigator = {
  setActiveTab: (tab: ShellTab) => void;
};

/** Goal from composer text or the latest user message in the thread. */
export function resolveAgentGoal(): string {
  const { prompt, messages } = usePromptStore.getState();
  const draft = prompt.trim();
  if (draft) return draft;

  const lastUser = [...messages].reverse().find((m) => m.role === "user");
  return lastUser?.content.trim() ?? "";
}

/** Create a new agent mission from chat context and switch to the agent panel. */
export async function launchAgentMission(
  navigate: ShellNavigator,
  explicitGoal?: string,
): Promise<boolean> {
  const goal = explicitGoal?.trim() || resolveAgentGoal();
  if (!goal) {
    Alert.alert(
      "Describe a mission",
      "Type a goal in the chat box or send a message, then plan a mission from the Agent tab.",
    );
    return false;
  }

  const store = useAgentMissionStore.getState();

  try {
    await store.createMission(goal);
    navigate.setActiveTab("agent");
    return true;
  } catch (err) {
    Alert.alert(
      "Agent unavailable",
      err instanceof Error ? err.message : "Could not create a mission plan.",
    );
    return false;
  }
}
