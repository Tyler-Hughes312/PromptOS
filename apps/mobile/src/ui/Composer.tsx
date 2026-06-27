import { useTheme } from "@/src/theme/ThemeProvider";
import { useElevation } from "@/src/theme/elevation";
import { radius } from "@/src/theme/tokens";
import type { ThinkingLevel } from "@promptos/shared";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { Image, Pressable, ScrollView, StyleSheet, TextInput, View } from "react-native";
import { IconButton } from "./IconButton";
import { Text } from "./Text";

export interface ComposerAttachment {
  uri: string;
  mimeType: "image/jpeg" | "image/png" | "image/webp" | "image/gif";
}

const THINKING_OPTIONS: Array<{ id: ThinkingLevel; label: string }> = [
  { id: "fast", label: "Fast" },
  { id: "balanced", label: "Balanced" },
  { id: "deep", label: "Deep" },
];

interface ComposerProps {
  value: string;
  onChange: (text: string) => void;
  onSubmit: () => void;
  onOpenActions?: () => void;
  onAddImage?: () => void;
  isLoading?: boolean;
  placeholder?: string;
  thinkingLevel: ThinkingLevel;
  onThinkingLevelChange: (level: ThinkingLevel) => void;
  attachments?: ComposerAttachment[];
  onRemoveAttachment?: (index: number) => void;
}

export function Composer({
  value,
  onChange,
  onSubmit,
  onOpenActions,
  onAddImage,
  isLoading,
  placeholder = "Message PromptOS…",
  thinkingLevel,
  onThinkingLevelChange,
  attachments = [],
  onRemoveAttachment,
}: ComposerProps) {
  const { colors } = useTheme();
  const elevation = useElevation();
  const canSubmit = (value.trim().length > 0 || attachments.length > 0) && !isLoading;

  const handleSubmit = () => {
    if (!canSubmit) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    onSubmit();
  };

  return (
    <View style={styles.wrap}>
      <View style={styles.thinkingRow}>
        {THINKING_OPTIONS.map((opt) => {
          const active = thinkingLevel === opt.id;
          return (
            <Pressable
              key={opt.id}
              onPress={() => onThinkingLevelChange(opt.id)}
              style={[
                styles.thinkingChip,
                {
                  backgroundColor: active ? colors.accentSoft : "transparent",
                  borderColor: active ? colors.accent : colors.borderSubtle,
                },
              ]}
            >
              <Text
                variant="caption"
                style={{ color: active ? colors.accent : colors.textSecondary, fontSize: 12 }}
              >
                {opt.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {attachments.length > 0 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.attachmentsRow}>
          {attachments.map((att, index) => (
            <View key={att.uri} style={styles.thumbWrap}>
              <Image source={{ uri: att.uri }} style={styles.thumb} />
              {onRemoveAttachment ? (
                <Pressable
                  onPress={() => onRemoveAttachment(index)}
                  style={[styles.removeBtn, { backgroundColor: colors.bgElevated }]}
                  hitSlop={8}
                >
                  <Ionicons name="close" size={14} color={colors.text} />
                </Pressable>
              ) : null}
            </View>
          ))}
        </ScrollView>
      ) : null}

      <View
        style={[
          styles.row,
          elevation.composer,
          {
            backgroundColor: colors.bgComposer,
            borderColor: colors.border,
          },
        ]}
      >
        {onOpenActions ? (
          <IconButton icon="add" onPress={onOpenActions} variant="soft" />
        ) : null}
        {onAddImage ? (
          <IconButton icon="image-outline" onPress={onAddImage} variant="soft" />
        ) : null}
        <TextInput
          style={[styles.input, { color: colors.text }]}
          value={value}
          onChangeText={onChange}
          placeholder={placeholder}
          placeholderTextColor={colors.textMuted}
          returnKeyType="send"
          blurOnSubmit={false}
          onSubmitEditing={handleSubmit}
          editable={!isLoading}
          showSoftInputOnFocus
          multiline={false}
        />
        <IconButton
          icon="arrow-up"
          onPress={handleSubmit}
          disabled={!canSubmit}
          loading={isLoading}
          variant={canSubmit ? "filled" : "soft"}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: 8,
  },
  thinkingRow: {
    flexDirection: "row",
    gap: 6,
    paddingHorizontal: 2,
  },
  thinkingChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.full,
    borderWidth: 1,
  },
  attachmentsRow: {
    maxHeight: 72,
  },
  thumbWrap: {
    marginRight: 8,
    position: "relative",
  },
  thumb: {
    width: 64,
    height: 64,
    borderRadius: radius.md,
  },
  removeBtn: {
    position: "absolute",
    top: -4,
    right: -4,
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderRadius: radius.xl,
    paddingHorizontal: 6,
    paddingVertical: 6,
    gap: 4,
    minHeight: 52,
  },
  input: {
    flex: 1,
    fontSize: 16,
    paddingHorizontal: 8,
    paddingVertical: 10,
    minHeight: 36,
  },
});
