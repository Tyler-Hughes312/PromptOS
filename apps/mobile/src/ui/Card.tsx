import { useTheme } from "@/src/theme/ThemeProvider";
import { useElevation } from "@/src/theme/elevation";
import { radius } from "@/src/theme/tokens";
import { StyleSheet, View, type ViewProps } from "react-native";

interface CardProps extends ViewProps {
  padded?: boolean;
  elevated?: boolean;
}

export function Card({ padded = true, elevated = true, style, children, ...props }: CardProps) {
  const { colors } = useTheme();
  const elevation = useElevation();

  return (
    <View
      style={[
        styles.card,
        elevated && elevation.card,
        {
          backgroundColor: colors.bgElevated,
          borderColor: colors.borderSubtle,
        },
        padded && styles.padded,
        style,
      ]}
      {...props}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.lg,
    borderWidth: 1,
  },
  padded: {
    padding: 16,
  },
});
