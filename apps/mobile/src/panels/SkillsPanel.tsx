import { SkillEditorSheet } from "@/src/components/SkillEditorSheet";
import { api } from "@/src/lib/api";
import { useSkillsStore } from "@/src/stores";
import { useShellStore } from "@/src/stores/shellStore";
import { screenPaddingX, useDockScrollPadding } from "@/src/theme/layout";
import { useTheme } from "@/src/theme/ThemeProvider";
import { Button, Card, Text, TextField } from "@/src/ui";
import type { Skill } from "@promptos/shared";
import BottomSheet from "@gorhom/bottom-sheet";
import { Ionicons } from "@expo/vector-icons";
import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  View,
} from "react-native";

export function SkillsPanel() {
  const { colors } = useTheme();
  const setToolsView = useShellStore((s) => s.setToolsView);
  const skillsStore = useSkillsStore();
  const scrollPad = useDockScrollPadding();
  const sheetRef = useRef<BottomSheet>(null);
  const [editingSkill, setEditingSkill] = useState<Skill | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [generating, setGenerating] = useState(false);
  const [generatePrompt, setGeneratePrompt] = useState("");
  const [showGenerate, setShowGenerate] = useState(false);

  useEffect(() => {
    void skillsStore.fetch();
  }, []);

  const openCreate = () => {
    setEditingSkill(null);
    sheetRef.current?.expand();
  };

  const openEdit = (skill: Skill) => {
    setEditingSkill(skill);
    sheetRef.current?.expand();
  };

  const handleDelete = (skill: Skill) => {
    Alert.alert("Delete skill", `Remove "${skill.name}"?`, [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: () => void skillsStore.remove(skill.id) },
    ]);
  };

  const handleGenerate = async () => {
    if (!generatePrompt.trim()) return;
    setGenerating(true);
    try {
      await apiGenerateSkill(generatePrompt.trim());
      setGeneratePrompt("");
      setShowGenerate(false);
      await skillsStore.fetch();
    } catch (err) {
      Alert.alert("Generate failed", err instanceof Error ? err.message : "Unknown error");
    } finally {
      setGenerating(false);
    }
  };

  const activeCount = skillsStore.skills.filter((s) => s.isEnabled).length;

  return (
    <>
      <ScrollView
        style={styles.flex}
        contentContainerStyle={[styles.scroll, { paddingBottom: scrollPad }]}
        keyboardShouldPersistTaps="always"
      >
        <Pressable style={styles.backRow} onPress={() => setToolsView("providers")}>
          <Ionicons name="chevron-back" size={20} color={colors.accent} />
          <Text variant="body" style={{ color: colors.accent }}>
            Tools
          </Text>
        </Pressable>

        <View style={styles.headerRow}>
          <View>
            <Text variant="title">Skills</Text>
            <Text variant="caption">{activeCount} active · teach custom behaviors</Text>
          </View>
          <Button label="Add" variant="secondary" onPress={openCreate} />
        </View>

        {skillsStore.error ? (
          <Card style={styles.errorCard}>
            <Text variant="caption" style={{ color: colors.danger }}>
              {skillsStore.error}
            </Text>
            <Button label="Retry" variant="secondary" onPress={() => void skillsStore.fetch()} />
          </Card>
        ) : null}

        <Pressable onPress={() => setShowGenerate((v) => !v)}>
          <Text variant="body" style={{ color: colors.accent, marginBottom: 12 }}>
            {showGenerate ? "Hide generate" : "Generate from prompt →"}
          </Text>
        </Pressable>

        {showGenerate ? (
          <Card style={styles.generateCard}>
            <TextField
              label="Describe the behavior"
              value={generatePrompt}
              onChangeText={setGeneratePrompt}
              placeholder="Always reply in formal business tone…"
              multiline
              style={styles.textArea}
            />
            <Button
              label="Generate skill"
              loading={generating}
              disabled={!generatePrompt.trim()}
              onPress={() => void handleGenerate()}
            />
          </Card>
        ) : null}

        {skillsStore.isLoading ? (
          <ActivityIndicator color={colors.accent} style={styles.loader} />
        ) : null}

        {skillsStore.skills.map((skill) => (
          <Card key={skill.id} style={styles.skillCard}>
            <View style={styles.skillHeader}>
              <Pressable style={styles.skillTitle} onPress={() => openEdit(skill)}>
                <Text variant="headline">{skill.name}</Text>
                <Text variant="caption">{skill.description}</Text>
              </Pressable>
              <Switch
                value={skill.isEnabled}
                onValueChange={(v) => void skillsStore.toggle(skill.id, v)}
                trackColor={{ false: colors.border, true: colors.accentSoft }}
                thumbColor={skill.isEnabled ? colors.accent : colors.textMuted}
              />
            </View>
            <View style={styles.skillMeta}>
              <View style={[styles.badge, { borderColor: colors.borderSubtle }]}>
                <Text variant="captionMuted">{skill.source === "bot" ? "Bot" : "User"}</Text>
              </View>
              <Pressable onPress={() => setExpandedId(expandedId === skill.id ? null : skill.id)}>
                <Text variant="caption" style={{ color: colors.accent }}>
                  {expandedId === skill.id ? "Hide instructions" : "View instructions"}
                </Text>
              </Pressable>
              <Pressable onPress={() => handleDelete(skill)}>
                <Text variant="caption" style={{ color: colors.danger }}>
                  Delete
                </Text>
              </Pressable>
            </View>
            {expandedId === skill.id ? (
              <Text variant="bodySecondary" style={styles.content}>
                {skill.content}
              </Text>
            ) : null}
            {skill.triggers.length > 0 ? (
              <Text variant="captionMuted">Triggers: {skill.triggers.join(", ")}</Text>
            ) : null}
          </Card>
        ))}

        {!skillsStore.isLoading && skillsStore.skills.length === 0 ? (
          <Text variant="bodySecondary" style={styles.empty}>
            No skills yet. Add one manually or say "save this as a skill" in chat.
          </Text>
        ) : null}
      </ScrollView>

      <SkillEditorSheet
        ref={sheetRef}
        skill={editingSkill}
        onClose={() => {
          sheetRef.current?.close();
          setEditingSkill(null);
        }}
        onSave={async (data) => {
          if (editingSkill) {
            await skillsStore.update(editingSkill.id, data);
          } else {
            await skillsStore.create(data);
          }
        }}
      />
    </>
  );
}

async function apiGenerateSkill(prompt: string) {
  await api.generateSkill({ prompt });
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  scroll: {
    paddingHorizontal: screenPaddingX,
    paddingTop: 8,
  },
  backRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginBottom: 12,
  },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 16,
    gap: 12,
  },
  generateCard: {
    gap: 12,
    marginBottom: 16,
  },
  loader: {
    marginVertical: 24,
  },
  skillCard: {
    marginBottom: 12,
    gap: 8,
  },
  skillHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
  },
  skillTitle: {
    flex: 1,
    gap: 4,
  },
  skillMeta: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    flexWrap: "wrap",
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1,
  },
  content: {
    marginTop: 4,
  },
  empty: {
    textAlign: "center",
    paddingVertical: 32,
  },
  errorCard: {
    marginBottom: 12,
    gap: 8,
  },
  textArea: {
    minHeight: 80,
    textAlignVertical: "top",
  },
});
