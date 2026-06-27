import { Redirect } from "expo-router";
import { useShellStore } from "@/src/stores/shellStore";
import { useEffect } from "react";

export default function AgentRedirect() {
  const setActiveTab = useShellStore((s) => s.setActiveTab);
  useEffect(() => {
    setActiveTab("agent");
  }, [setActiveTab]);
  return <Redirect href="/" />;
}
