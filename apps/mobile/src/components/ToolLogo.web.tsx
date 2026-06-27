import type { ToolId } from "@promptos/shared";
import { isLocalDeviceTool } from "@promptos/shared";
import type { ViewStyle } from "react-native";
import { StyleSheet, Text, View } from "react-native";
import { ProviderBrandIcon } from "./ProviderBrandIcon";

interface ToolLogoProps {
  toolId: ToolId;
  size?: number;
  style?: ViewStyle;
  variant?: "avatar" | "color" | "combine-color";
}

export function ToolLogo({ toolId, size = 42, style }: ToolLogoProps) {
  if (isLocalDeviceTool(toolId)) {
    return (
      <View style={[styles.localIcon, { width: size, height: size, borderRadius: size / 2 }, style]}>
        <Text style={[styles.localEmoji, { fontSize: size * 0.48 }]}>🦙</Text>
      </View>
    );
  }

  return <ProviderBrandIcon brand={toolId} size={size} style={style} />;
}

const styles = StyleSheet.create({
  localIcon: {
    backgroundColor: "rgba(99,102,241,0.15)",
    alignItems: "center",
    justifyContent: "center",
  },
  localEmoji: {
    lineHeight: undefined,
  },
});
