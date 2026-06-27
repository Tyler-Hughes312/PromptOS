module.exports = function (api) {
  api.cache(true);

  // Streamdown bundle mode adds a second worklets plugin that conflicts with
  // react-native-reanimated in Expo Go. Enable only for native dev builds.
  const useStreamdownBundle =
    process.env.EXPO_PUBLIC_STREAMDOWN_BUNDLE === "1" ||
    process.env.EXPO_PUBLIC_NATIVE_LLAMA === "1";

  const plugins = [];

  if (useStreamdownBundle) {
    plugins.push([
      "react-native-worklets/plugin",
      {
        bundleMode: true,
        workletizableModules: ["remend"],
      },
    ]);
  }

  plugins.push("react-native-reanimated/plugin");

  return {
    presets: ["babel-preset-expo"],
    plugins,
  };
};
