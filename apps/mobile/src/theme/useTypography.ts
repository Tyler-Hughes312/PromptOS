import { useTheme } from "@/src/theme/ThemeProvider";
import { createTypography } from "@/src/theme/createTypography";
import { useMemo } from "react";

export function useTypography() {
  const { colors } = useTheme();
  return useMemo(() => createTypography(colors), [colors]);
}
