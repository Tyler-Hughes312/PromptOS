import type {
  AgentConfirmPayload,
  AgentMissionSummary,
  AgentPlan,
  AgentSessionStatus,
  AgentStepUpdate,
} from "@promptos/shared";
import { create } from "zustand";

export interface AgentMissionState {
  taskId: string;
  goal: string;
  status: AgentSessionStatus;
  plan: AgentPlan | null;
  stepUpdates: AgentStepUpdate[];
  isPlanning: boolean;
  isExecuting: boolean;
  error: string | null;
  startedAt: string;
  completedAt?: string;
  pendingConfirmation?: AgentConfirmPayload | null;
  finalAnswer?: string | null;
}

function summaryToMission(summary: AgentMissionSummary): AgentMissionState {
  return {
    taskId: summary.taskId,
    goal: summary.goal,
    status: summary.status,
    plan: null,
    stepUpdates: [],
    isPlanning: false,
    isExecuting: summary.status === "running",
    error: null,
    startedAt: summary.startedAt,
    completedAt: summary.completedAt,
    pendingConfirmation: null,
    finalAnswer: null,
  };
}

function sessionToMission(
  taskId: string,
  session: Record<string, unknown>,
  existing?: AgentMissionState,
): AgentMissionState {
  const plan = (session.plan as AgentPlan | undefined) ?? existing?.plan ?? null;
  const stepUpdates = (session.stepUpdates as AgentStepUpdate[] | undefined) ?? existing?.stepUpdates ?? [];
  const status = (session.status as AgentSessionStatus) ?? existing?.status ?? "planning";

  return {
    taskId,
    goal: String(session.goal ?? existing?.goal ?? ""),
    status,
    plan,
    stepUpdates,
    isPlanning: existing?.isPlanning ?? false,
    isExecuting: existing?.isExecuting ?? status === "running",
    error: session.error ? String(session.error) : existing?.error ?? null,
    startedAt: String(session.startedAt ?? existing?.startedAt ?? new Date().toISOString()),
    completedAt: session.completedAt ? String(session.completedAt) : existing?.completedAt,
    pendingConfirmation: existing?.pendingConfirmation ?? null,
    finalAnswer: session.finalAnswer ? String(session.finalAnswer) : existing?.finalAnswer ?? null,
  };
}

interface AgentMissionStore {
  missions: AgentMissionState[];
  selectedMissionId: string | null;
  isLoading: boolean;
  fetchMissions: () => Promise<void>;
  hydrateMission: (taskId: string) => Promise<void>;
  createMission: (goal: string) => Promise<string>;
  selectMission: (taskId: string | null) => void;
  executeMission: (taskId: string, approvedSteps: string[]) => void;
  confirmMission: (taskId: string, stepId: string, approved: boolean) => void;
  cancelMission: (taskId: string) => Promise<void>;
  runningCount: () => number;
}

function postFinalAnswerToChat(finalAnswer: string | undefined): void {
  if (!finalAnswer?.trim()) return;
  void (async () => {
    const { usePromptStore } = await import("./index");
    usePromptStore.getState().postAgentResult(finalAnswer);
  })();
}

export const useAgentMissionStore = create<AgentMissionStore>((set, get) => ({
  missions: [],
  selectedMissionId: null,
  isLoading: false,

  runningCount: () =>
    get().missions.filter((m) => m.status === "running" || m.isExecuting).length,

  fetchMissions: async () => {
    set({ isLoading: true });
    try {
      const { api } = await import("../lib/api");
      const { missions: summaries } = await api.listAgentMissions();
      set((s) => {
        const byId = new Map(s.missions.map((m) => [m.taskId, m]));
        return {
          missions: summaries.map((summary) => {
            const existing = byId.get(summary.taskId);
            const base = summaryToMission(summary);
            if (!existing) return base;
            return {
              ...base,
              plan: existing.plan,
              stepUpdates: existing.stepUpdates.length > 0 ? existing.stepUpdates : base.stepUpdates,
              isPlanning: existing.isPlanning,
              isExecuting: existing.isExecuting || base.status === "running",
              error: existing.error,
              pendingConfirmation: existing.pendingConfirmation,
              finalAnswer: existing.finalAnswer,
            };
          }),
          isLoading: false,
        };
      });
    } catch {
      set({ isLoading: false });
    }
  },

  hydrateMission: async (taskId) => {
    try {
      const { api } = await import("../lib/api");
      const session = await api.getAgentSession(taskId);
      set((s) => ({
        missions: s.missions.map((m) =>
          m.taskId === taskId ? sessionToMission(taskId, session, m) : m,
        ),
      }));
    } catch {
      // ignore hydration errors
    }
  },

  createMission: async (goal) => {
    const tempId = `planning-${Date.now()}`;
    set((s) => ({
      missions: [
        {
          taskId: tempId,
          goal,
          status: "planning",
          plan: null,
          stepUpdates: [],
          isPlanning: true,
          isExecuting: false,
          error: null,
          startedAt: new Date().toISOString(),
          pendingConfirmation: null,
          finalAnswer: null,
        },
        ...s.missions,
      ],
      selectedMissionId: tempId,
    }));

    try {
      const { api } = await import("../lib/api");
      const result = await api.createAgentPlan(goal);
      set((s) => ({
        missions: s.missions.map((m) =>
          m.taskId === tempId
            ? {
                taskId: result.taskId,
                goal: result.plan.goal,
                status: "awaiting_approval" as const,
                plan: result.plan,
                stepUpdates: [],
                isPlanning: false,
                isExecuting: false,
                error: null,
                startedAt: new Date().toISOString(),
                pendingConfirmation: null,
                finalAnswer: null,
              }
            : m,
        ),
        selectedMissionId: result.taskId,
      }));
      return result.taskId;
    } catch (err) {
      const message = err instanceof Error ? err.message : "Plan failed";
      set((s) => ({
        missions: s.missions.filter((m) => m.taskId !== tempId),
        selectedMissionId: s.selectedMissionId === tempId ? null : s.selectedMissionId,
      }));
      throw new Error(message);
    }
  },

  selectMission: (taskId) => {
    set({ selectedMissionId: taskId });
    if (taskId) void get().hydrateMission(taskId);
  },

  executeMission: (taskId, approvedSteps) => {
    set((s) => ({
      missions: s.missions.map((m) =>
        m.taskId === taskId
          ? {
              ...m,
              isExecuting: true,
              status: "running",
              stepUpdates: [],
              error: null,
              pendingConfirmation: null,
            }
          : m,
      ),
    }));

    void (async () => {
      const { api } = await import("../lib/api");
      try {
        const result = await api.executeAgentPlan(
          taskId,
          approvedSteps,
          (update) => {
            set((s) => ({
              missions: s.missions.map((m) =>
                m.taskId === taskId
                  ? { ...m, stepUpdates: [...m.stepUpdates, update as AgentStepUpdate] }
                  : m,
              ),
            }));
          },
          (confirmPayload) => {
            set((s) => ({
              missions: s.missions.map((m) =>
                m.taskId === taskId
                  ? {
                      ...m,
                      isExecuting: false,
                      status: "awaiting_confirmation",
                      pendingConfirmation: confirmPayload,
                    }
                  : m,
              ),
            }));
          },
        );

        if (result.paused) return;

        set((s) => ({
          missions: s.missions.map((m) =>
            m.taskId === taskId
              ? {
                  ...m,
                  isExecuting: false,
                  status: "completed" as const,
                  completedAt: new Date().toISOString(),
                  finalAnswer: result.finalAnswer ?? null,
                  pendingConfirmation: null,
                }
              : m,
          ),
        }));
        postFinalAnswerToChat(result.finalAnswer);
      } catch (err) {
        const message = err instanceof Error ? err.message : "Execution failed";
        set((s) => ({
          missions: s.missions.map((m) =>
            m.taskId === taskId
              ? { ...m, isExecuting: false, status: "failed" as const, error: message }
              : m,
          ),
        }));
      }
    })();
  },

  confirmMission: (taskId, stepId, approved) => {
    set((s) => ({
      missions: s.missions.map((m) =>
        m.taskId === taskId
          ? { ...m, isExecuting: true, status: "running", pendingConfirmation: null }
          : m,
      ),
    }));

    void (async () => {
      const { api } = await import("../lib/api");
      try {
        const result = await api.confirmAgentStep(taskId, stepId, approved, (update) => {
          set((s) => ({
            missions: s.missions.map((m) =>
              m.taskId === taskId
                ? { ...m, stepUpdates: [...m.stepUpdates, update as AgentStepUpdate] }
                : m,
            ),
          }));
        });

        set((s) => ({
          missions: s.missions.map((m) =>
            m.taskId === taskId
              ? {
                  ...m,
                  isExecuting: false,
                  status: "completed" as const,
                  completedAt: new Date().toISOString(),
                  finalAnswer: result.finalAnswer ?? null,
                }
              : m,
          ),
        }));
        postFinalAnswerToChat(result.finalAnswer);
      } catch (err) {
        const message = err instanceof Error ? err.message : "Confirmation failed";
        set((s) => ({
          missions: s.missions.map((m) =>
            m.taskId === taskId
              ? { ...m, isExecuting: false, status: "failed" as const, error: message }
              : m,
          ),
        }));
      }
    })();
  },

  cancelMission: async (taskId) => {
    const { api } = await import("../lib/api");
    await api.cancelAgentSession(taskId);
    set((s) => ({
      missions: s.missions.map((m) =>
        m.taskId === taskId
          ? { ...m, status: "cancelled" as const, isExecuting: false, completedAt: new Date().toISOString() }
          : m,
      ),
      selectedMissionId: s.selectedMissionId === taskId ? null : s.selectedMissionId,
    }));
  },
}));
