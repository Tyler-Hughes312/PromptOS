import Constants from "expo-constants";
import { Platform } from "react-native";

/** True when running inside the Expo Go client (no custom native modules). */
export function isExpoGo(): boolean {
  return Constants.appOwnership === "expo";
}

export function isLocalLlamaPlatformSupported(): boolean {
  return Platform.OS === "ios" || Platform.OS === "android";
}
