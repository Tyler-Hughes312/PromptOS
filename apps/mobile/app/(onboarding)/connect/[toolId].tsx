import { ConnectProviderWizard } from "@/src/components/ConnectProviderWizard";
import { useSubscriptionStore } from "@/src/stores";
import { useShellStore } from "@/src/stores/shellStore";
import { Button, Screen, Text } from "@/src/ui";
import { isCloudToolId } from "@promptos/shared";
import { useLocalSearchParams, useRouter } from "expo-router";
import { View } from "react-native";

export default function ConnectProviderScreen() {
  const router = useRouter();
  const { toolId } = useLocalSearchParams<{ toolId: string }>();
  const subs = useSubscriptionStore();

  if (!toolId || !isCloudToolId(toolId)) {
    return (
      <Screen edges={["top", "bottom"]}>
        <View style={{ padding: 24, gap: 16 }}>
          <Text>Unknown provider.</Text>
          <Button label="Back to providers" onPress={() => router.replace("/(onboarding)/connect")} />
        </View>
      </Screen>
    );
  }

  return (
    <Screen edges={["top", "bottom"]}>
      <ConnectProviderWizard
        toolId={toolId}
        onBack={() => router.back()}
        onSuccess={async () => {
          await subs.fetch();
          router.replace("/");
          useShellStore.getState().setActiveTab("tools");
        }}
        onPickDifferentProvider={() => router.push("/(onboarding)/connect")}
      />
    </Screen>
  );
}
