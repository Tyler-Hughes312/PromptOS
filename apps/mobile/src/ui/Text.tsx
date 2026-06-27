import { useTheme } from "@/src/theme/ThemeProvider";
import { useTypography } from "@/src/theme/useTypography";
import { Text as RNText, type TextProps as RNTextProps, type TextStyle } from "react-native";
import type { createTypography } from "@/src/theme/createTypography";

type Variant = keyof ReturnType<typeof createTypography>;

interface AppTextProps extends RNTextProps {
  variant?: Variant;
  color?: string;
}

export function Text({ variant = "body", color, style, ...props }: AppTextProps) {
  const { colors } = useTheme();
  const typography = useTypography();
  return (
    <RNText
      style={[typography[variant], color ? { color } : undefined, style as TextStyle]}
      {...props}
    />
  );
}
