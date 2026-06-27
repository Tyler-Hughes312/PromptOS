import { Redirect } from "expo-router";
import { useShellStore } from "@/src/stores/shellStore";
import { useEffect } from "react";

export default function SpendRedirect() {
  const setActiveTab = useShellStore((s) => s.setActiveTab);
  useEffect(() => {
    setActiveTab("spend");
  }, [setActiveTab]);
  return <Redirect href="/" />;
}
