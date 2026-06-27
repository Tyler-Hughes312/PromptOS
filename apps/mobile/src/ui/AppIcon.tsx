import { Ionicons } from "@expo/vector-icons";
import type { StyleProp, TextStyle } from "react-native";

interface AppIconProps {
  name: keyof typeof Ionicons.glyphMap;
  size?: number;
  color?: string;
  style?: StyleProp<TextStyle>;
}

export function AppIcon({ name, size = 20, color, style }: AppIconProps) {
  return <Ionicons name={name} size={size} color={color} style={style} />;
}
