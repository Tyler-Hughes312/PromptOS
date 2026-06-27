import { useTheme } from "@/src/theme/ThemeProvider";
import { radius } from "@/src/theme/tokens";
import { Text } from "./Text";
import { StyleSheet, TextInput, type TextInputProps, View } from "react-native";

interface TextFieldProps extends TextInputProps {
  label?: string;
}

export function TextField({ label, style, ...props }: TextFieldProps) {
  const { colors } = useTheme();

  return (
    <View style={styles.wrap}>
      {label ? <Text variant="caption">{label}</Text> : null}
      <TextInput
        placeholderTextColor={colors.textMuted}
        style={[
          styles.input,
          {
            backgroundColor: colors.bgElevated,
            borderColor: colors.border,
            color: colors.text,
          },
          style,
        ]}
        blurOnSubmit={false}
        showSoftInputOnFocus
        {...props}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 6 },
  input: {
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 16,
    minHeight: 48,
  },
});
