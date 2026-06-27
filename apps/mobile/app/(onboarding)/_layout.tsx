import { Stack } from "expo-router";

export default function OnboardingLayout() {
  return (
    <Stack screenOptions={{ headerShown: false, gestureEnabled: true }}>
      <Stack.Screen name="connect" />
      <Stack.Screen name="connect/[toolId]" />
      <Stack.Screen name="claude" />
    </Stack>
  );
}
