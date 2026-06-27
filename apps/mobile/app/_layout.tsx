import {
  DMSans_400Regular,
  DMSans_500Medium,
  DMSans_700Bold,
  useFonts as useDMSans,
} from "@expo-google-fonts/dm-sans";
import {
  JetBrainsMono_400Regular,
  JetBrainsMono_500Medium,
  useFonts as useJetBrains,
} from "@expo-google-fonts/jetbrains-mono";
import { Ionicons } from "@expo/vector-icons";
import { useFonts as useExpoFonts } from "expo-font";
import { LocalLlamaWebViewHost } from "@/src/components/LocalLlamaWebViewHost";
import { useAuthStore } from "@/src/stores";
import { ThemeProvider, useTheme } from "@/src/theme/ThemeProvider";
import { darkTheme } from "@/src/theme/themes/dark";
import { Stack, useRouter, useSegments } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { useEffect } from "react";
import { ActivityIndicator, Platform, View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { BottomSheetModalProvider } from "@gorhom/bottom-sheet";
import { KeyboardProvider } from "@/src/lib/keyboard";
import { StatusBar } from "expo-status-bar";
import "react-native-reanimated";

export { ErrorBoundary } from "expo-router";

SplashScreen.preventAutoHideAsync();

function RootNavigator() {
  const { colors } = useTheme();
  const { user, isLoading, initialize } = useAuthStore();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    const unsub = initialize();
    return unsub;
  }, [initialize]);

  useEffect(() => {
    if (isLoading) return;
    SplashScreen.hideAsync();

    const inAuth = segments[0] === "(auth)";

    if (!user && !inAuth) {
      router.replace("/(auth)/login");
    } else if (user && inAuth) {
      router.replace("/");
    }
  }, [user, isLoading, segments, router]);

  if (isLoading) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg, alignItems: "center", justifyContent: "center" }}>
        <ActivityIndicator size="large" color={colors.accent} />
      </View>
    );
  }

  return (
    <>
      <StatusBar style={colors.statusBar} translucent={Platform.OS === "android"} />
      <LocalLlamaWebViewHost />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: "transparent" }, animation: "fade" }}>
        <Stack.Screen name="index" options={{ animation: "none" }} />
        <Stack.Screen name="(auth)" />
        <Stack.Screen name="(onboarding)" options={{ animation: "slide_from_right", gestureEnabled: true }} />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  const [dmLoaded, dmError] = useDMSans({ DMSans_400Regular, DMSans_500Medium, DMSans_700Bold });
  const [monoLoaded, monoError] = useJetBrains({ JetBrainsMono_400Regular, JetBrainsMono_500Medium });
  const [iconsLoaded, iconsError] = useExpoFonts({ ...Ionicons.font });

  const loaded = dmLoaded && monoLoaded && iconsLoaded;
  const error = dmError ?? monoError ?? iconsError;

  useEffect(() => {
    if (error) throw error;
  }, [error]);

  if (!loaded) {
    return (
      <View style={{ flex: 1, backgroundColor: darkTheme.bg, alignItems: "center", justifyContent: "center" }}>
        <ActivityIndicator size="large" color={darkTheme.accent} />
      </View>
    );
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <KeyboardProvider>
          <ThemeProvider>
            <BottomSheetModalProvider>
              <RootNavigator />
            </BottomSheetModalProvider>
          </ThemeProvider>
        </KeyboardProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
