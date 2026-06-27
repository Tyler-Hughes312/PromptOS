import type { AgentMissionState } from "@/src/stores/agentMissionStore";

const PAST_MISSION_LIMIT = 3;

function normalizeGoal(goal: string): string {
  return goal.trim().toLowerCase().replace(/\s+/g, " ");
}

function missionPriority(mission: AgentMissionState): number {
  if (mission.isExecuting || mission.status === "running") return 6;
  if (mission.status === "awaiting_approval") return 5;
  if (mission.isPlanning || mission.status === "planning") return 4;
  if (mission.status === "failed") return 3;
  if (mission.status === "completed") return 2;
  return 0;
}

function missionTimestamp(mission: AgentMissionState): number {
  const iso = mission.completedAt ?? mission.startedAt;
  const t = new Date(iso).getTime();
  return Number.isNaN(t) ? 0 : t;
}

/** Keep the single most relevant mission per goal (drops duplicate drafts). */
export function dedupeMissionsByGoal(missions: AgentMissionState[]): AgentMissionState[] {
  const best = new Map<string, AgentMissionState>();

  for (const mission of missions) {
    const key = normalizeGoal(mission.goal);
    if (!key) continue;

    const existing = best.get(key);
    if (!existing) {
      best.set(key, mission);
      continue;
    }

    const priorityDiff = missionPriority(mission) - missionPriority(existing);
    if (priorityDiff > 0 || (priorityDiff === 0 && missionTimestamp(mission) > missionTimestamp(existing))) {
      best.set(key, mission);
    }
  }

  return [...best.values()].sort((a, b) => missionTimestamp(b) - missionTimestamp(a));
}

export function isActiveMission(mission: AgentMissionState): boolean {
  if (mission.isPlanning || mission.isExecuting) return true;
  return mission.status === "planning" || mission.status === "awaiting_approval" || mission.status === "running" || mission.status === "failed";
}

export function partitionMissions(missions: AgentMissionState[]): {
  active: AgentMissionState[];
  past: AgentMissionState[];
  hiddenPastCount: number;
} {
  const deduped = dedupeMissionsByGoal(missions);
  const active = deduped.filter(isActiveMission);
  const completed = deduped.filter((m) => m.status === "completed");
  const past = completed.slice(0, PAST_MISSION_LIMIT);
  const hiddenPastCount = Math.max(0, completed.length - past.length);

  return { active, past, hiddenPastCount };
}
