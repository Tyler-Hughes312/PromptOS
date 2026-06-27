/** @type {import('expo/config').ExpoConfig} */
module.exports = ({ config }) => {
  const useNativeLlama = process.env.EXPO_PUBLIC_NATIVE_LLAMA === "1";

  const plugins = [
    "expo-router",
    "expo-web-browser",
    "expo-asset",
    "expo-secure-store",
    "expo-font",
    [
      "expo-splash-screen",
      {
        image: "./assets/images/splash-icon.png",
        resizeMode: "contain",
        backgroundColor: "#0a0a0f",
      },
    ],
    [
      "expo-build-properties",
      useNativeLlama
        ? {
            ios: { newArchEnabled: true },
            android: { newArchEnabled: true },
          }
        : {},
    ],
  ];

  // Dev client + llama.rn only for native builds (install:iphone), not Expo Go.
  if (useNativeLlama) {
    plugins.push("expo-dev-client");
    plugins.push([
      "llama.rn",
      {
        enableEntitlements: true,
        forceCxx20: true,
        enableOpenCL: true,
      },
    ]);
  }

  return {
    ...config,
    name: "PromptOS",
    slug: "promptos",
    version: "0.1.0",
    orientation: "portrait",
    icon: "./assets/images/icon.png",
    scheme: "promptos",
    userInterfaceStyle: "dark",
    ios: {
      supportsTablet: true,
      bundleIdentifier: "com.promptos.app",
    },
    android: {
      softwareKeyboardLayoutMode: "resize",
      adaptiveIcon: {
        backgroundColor: "#E6F4FE",
        foregroundImage: "./assets/images/android-icon-foreground.png",
        backgroundImage: "./assets/images/android-icon-background.png",
        monochromeImage: "./assets/images/android-icon-monochrome.png",
      },
      predictiveBackGestureEnabled: false,
    },
    web: {
      bundler: "metro",
      output: "static",
      favicon: "./assets/images/favicon.png",
    },
    plugins,
    experiments: {
      typedRoutes: true,
    },
  };
};
