import { AppShell } from "@/src/components/AppShell";
import { useAuthStore, useSubscriptionStore } from "@/src/stores";
import { useRouter, useSegments } from "expo-router";
import { useEffect, useRef } from "react";

export default function MainScreen() {
  const router = useRouter();
  const segments = useSegments();
  const auth = useAuthStore();
  const subs = useSubscriptionStore();
  const onboardingChecked = useRef(false);

  useEffect(() => {
    if (auth.isDevMode || onboardingChecked.current) return;
    if (auth.isLoading || !auth.profile) return;
    if (auth.profile.onboardingComplete || auth.onboardingSkipped) return;
    if (subs.isLoading) return;
    if (subs.tools.some((t) => t.isActive)) {
      void useAuthStore.getState().completeOnboarding();
      return;
    }
    if (segments[0] === "(onboarding)") return;

    onboardingChecked.current = true;
    router.push("/(onboarding)/claude");
  }, [
    auth.isDevMode,
    auth.isLoading,
    auth.profile,
    auth.onboardingSkipped,
    subs.isLoading,
    subs.tools,
    segments,
    router,
  ]);

  return <AppShell />;
}
