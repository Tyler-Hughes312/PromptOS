import { ConnectProviderWizard } from "@/src/components/ConnectProviderWizard";
import { useAuthStore } from "@/src/stores";
import { useShellStore } from "@/src/stores/shellStore";
import { useRouter } from "expo-router";

export function ConnectClaudeWizard() {
  const router = useRouter();
  const skipOnboarding = useAuthStore((s) => s.skipOnboarding);
  const completeOnboarding = useAuthStore((s) => s.completeOnboarding);

  return (
    <ConnectProviderWizard
      toolId="anthropic"
      showSkip
      onBack={() => router.back()}
      onSuccess={async () => {
        await completeOnboarding();
        router.replace("/");
        useShellStore.getState().setActiveTab("home");
      }}
      onPickDifferentProvider={() => router.push("/(onboarding)/connect")}
      onSkip={() => {
        skipOnboarding();
        router.replace("/");
      }}
    />
  );
}
