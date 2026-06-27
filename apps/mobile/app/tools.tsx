import { Redirect } from "expo-router";
import { useShellStore } from "@/src/stores/shellStore";
import { useEffect } from "react";

export default function ToolsRedirect() {
  const setActiveTab = useShellStore((s) => s.setActiveTab);
  useEffect(() => {
    setActiveTab("tools");
  }, [setActiveTab]);
  return <Redirect href="/" />;
}
