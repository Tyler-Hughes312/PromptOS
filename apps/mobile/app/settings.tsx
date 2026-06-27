import { Redirect } from "expo-router";
import { useShellStore } from "@/src/stores/shellStore";
import { useEffect } from "react";

export default function SettingsRedirect() {
  const setActiveTab = useShellStore((s) => s.setActiveTab);
  useEffect(() => {
    setActiveTab("settings");
  }, [setActiveTab]);
  return <Redirect href="/" />;
}
