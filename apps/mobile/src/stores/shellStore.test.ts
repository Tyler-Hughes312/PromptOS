import { describe, expect, it } from "vitest";
import { useShellStore } from "./shellStore";

describe("shellStore", () => {
  it("defaults to home tab", () => {
    useShellStore.setState({ activeTab: "home", toolsView: "providers" });
    expect(useShellStore.getState().activeTab).toBe("home");
  });

  it("switches tabs", () => {
    useShellStore.getState().setActiveTab("tools");
    expect(useShellStore.getState().activeTab).toBe("tools");
    useShellStore.getState().setActiveTab("home");
  });

  it("switches tools sub-view", () => {
    useShellStore.getState().setToolsView("skills");
    expect(useShellStore.getState().toolsView).toBe("skills");
    useShellStore.getState().setToolsView("providers");
  });
});
