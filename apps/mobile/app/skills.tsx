import { useShellStore } from "@/src/stores/shellStore";
import { Redirect } from "expo-router";
import { useEffect } from "react";

export default function SkillsScreen() {
  const setActiveTab = useShellStore((s) => s.setActiveTab);
  const setToolsView = useShellStore((s) => s.setToolsView);

  useEffect(() => {
    setActiveTab("tools");
    setToolsView("skills");
  }, []);

  return <Redirect href="/" />;
}
