import { Ionicons } from "@expo/vector-icons";
import type { StyleProp, TextStyle } from "react-native";

interface AppIconProps {
  name: keyof typeof Ionicons.glyphMap;
  size?: number;
  color?: string;
  style?: StyleProp<TextStyle>;
}

/** Web wrapper — ensures ionicons font-family is applied (RN-web can omit it and show empty boxes). */
export function AppIcon({ name, size = 20, color, style }: AppIconProps) {
  return (
    <Ionicons
      name={name}
      size={size}
      color={color}
      style={[{ fontFamily: "ionicons", lineHeight: size }, style]}
    />
  );
}
