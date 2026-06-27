import { api } from "@/src/lib/api";
import { useTheme } from "@/src/theme/ThemeProvider";
import { Button, Text, TextField } from "@/src/ui";
import type { Skill } from "@promptos/shared";
import BottomSheet, { BottomSheetBackdrop, BottomSheetScrollView } from "@gorhom/bottom-sheet";
import { forwardRef, useCallback, useEffect, useMemo, useState } from "react";
import { StyleSheet, View } from "react-native";

interface SkillEditorSheetProps {
  skill: Skill | null;
  onClose: () => void;
  onSave: (patch: {
    name: string;
    description: string;
    content: string;
    triggers: string[];
  }) => Promise<void>;
}

export const SkillEditorSheet = forwardRef<BottomSheet, SkillEditorSheetProps>(
  function SkillEditorSheet({ skill, onClose, onSave }, ref) {
    const { colors } = useTheme();
    const snapPoints = useMemo(() => ["75%"], []);
    const [name, setName] = useState(skill?.name ?? "");
    const [description, setDescription] = useState(skill?.description ?? "");
    const [content, setContent] = useState(skill?.content ?? "");
    const [triggers, setTriggers] = useState(skill?.triggers.join(", ") ?? "");
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
      setName(skill?.name ?? "");
      setDescription(skill?.description ?? "");
      setContent(skill?.content ?? "");
      setTriggers(skill?.triggers.join(", ") ?? "");
      setError(null);
    }, [skill]);

    const resetFields = useCallback(() => {
      setName(skill?.name ?? "");
      setDescription(skill?.description ?? "");
      setContent(skill?.content ?? "");
      setTriggers(skill?.triggers.join(", ") ?? "");
      setError(null);
    }, [skill]);

    const renderBackdrop = useCallback(
      (props: React.ComponentProps<typeof BottomSheetBackdrop>) => (
        <BottomSheetBackdrop {...props} disappearsOnIndex={-1} appearsOnIndex={0} />
      ),
      [],
    );

    const handleSave = async () => {
      if (!name.trim() || !description.trim() || !content.trim()) {
        setError("Fill in name, description, and instructions.");
        return;
      }
      setSaving(true);
      setError(null);
      try {
        await onSave({
          name: name.trim(),
          description: description.trim(),
          content: content.trim(),
          triggers: triggers
            .split(",")
            .map((t) => t.trim())
            .filter(Boolean),
        });
        onClose();
      } catch (err) {
        setError(err instanceof Error ? err.message : "Save failed");
      } finally {
        setSaving(false);
      }
    };

    return (
      <BottomSheet
        ref={ref}
        index={-1}
        snapPoints={snapPoints}
        enablePanDownToClose
        onClose={() => {
          resetFields();
          onClose();
        }}
        backdropComponent={renderBackdrop}
        backgroundStyle={{ backgroundColor: colors.bgElevated }}
        handleIndicatorStyle={{ backgroundColor: colors.textMuted }}
        keyboardBehavior="interactive"
        keyboardBlurBehavior="restore"
        onChange={(index) => {
          if (index >= 0 && skill) resetFields();
        }}
      >
        <BottomSheetScrollView contentContainerStyle={styles.content}>
          <Text variant="headline">{skill ? "Edit skill" : "New skill"}</Text>
          <TextField label="Name (kebab-case)" value={name} onChangeText={setName} autoCapitalize="none" />
          <TextField label="When to use" value={description} onChangeText={setDescription} />
          <TextField
            label="Instructions"
            value={content}
            onChangeText={setContent}
            multiline
            style={styles.textArea}
          />
          <TextField
            label="Triggers (comma-separated)"
            value={triggers}
            onChangeText={setTriggers}
            autoCapitalize="none"
          />
          {error ? (
            <Text variant="body" style={{ color: colors.danger }}>
              {error}
            </Text>
          ) : null}
          <Button label={skill ? "Save changes" : "Create skill"} loading={saving} onPress={() => void handleSave()} />
        </BottomSheetScrollView>
      </BottomSheet>
    );
  },
);

const styles = StyleSheet.create({
  content: {
    padding: 20,
    gap: 12,
  },
  textArea: {
    minHeight: 120,
    textAlignVertical: "top",
  },
});
