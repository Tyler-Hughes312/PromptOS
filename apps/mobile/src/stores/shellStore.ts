import { create } from "zustand";

export type ShellTab = "home" | "tools" | "spend" | "agent" | "settings";
export type ToolsView = "providers" | "skills";

interface ShellState {
  activeTab: ShellTab;
  toolsView: ToolsView;
  setActiveTab: (tab: ShellTab) => void;
  setToolsView: (view: ToolsView) => void;
}

export const useShellStore = create<ShellState>((set) => ({
  activeTab: "home",
  toolsView: "providers",
  setActiveTab: (tab) => set({ activeTab: tab }),
  setToolsView: (view) => set({ toolsView: view }),
}));
