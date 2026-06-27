import * as Haptics from "expo-haptics";
import { LinearGradient } from "expo-linear-gradient";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useMobileLayout } from "../theme/layout";
import { colors, radius } from "../theme/tokens";
import { typography } from "../theme/typography";

interface QuickActionBarProps {
  googleConnected: boolean;
  onLaunchAgent: (goal?: string) => void;
  onCreateDoc: () => void;
  onCreateSlides: () => void;
  onCreateSheet: () => void;
  onCreateMarkdown: () => void;
  onCreatePdf: () => void;
  onConnectGoogle: () => void;
  onClearChat: () => void;
  onViewUsage: () => void;
  disabled?: boolean;
  compact?: boolean;
}

const ACTIONS = [
  { id: "agent", label: "Agent", glyph: "◎" },
  { id: "usage", label: "Usage", glyph: "◈" },
  { id: "doc", label: "Doc", glyph: "📄" },
  { id: "slides", label: "Slides", glyph: "📊" },
  { id: "sheet", label: "Sheet", glyph: "📋" },
  { id: "markdown", label: "MD", glyph: "📝" },
  { id: "pdf", label: "PDF", glyph: "📕" },
  { id: "clear", label: "Clear", glyph: "↺" },
] as const;

export function QuickActionBar({
  googleConnected,
  onLaunchAgent,
  onCreateDoc,
  onCreateSlides,
  onCreateSheet,
  onCreateMarkdown,
  onCreatePdf,
  onConnectGoogle,
  onClearChat,
  onViewUsage,
  disabled,
  compact: compactProp,
}: QuickActionBarProps) {
  const mobile = useMobileLayout();
  const compact = compactProp ?? mobile;

  const handlePress = (id: typeof ACTIONS[number]["id"]) => {
    if (disabled) return;
    Haptics.selectionAsync();
    if (id === "agent") onLaunchAgent();
    if (id === "usage") onViewUsage();
    if (id === "doc") onCreateDoc();
    if (id === "slides") onCreateSlides();
    if (id === "sheet") onCreateSheet();
    if (id === "markdown") onCreateMarkdown();
    if (id === "pdf") onCreatePdf();
    if (id === "clear") onClearChat();
  };

  return (
    <View style={[styles.wrap, compact && styles.wrapCompact]}>
      {!googleConnected && !compact && (
        <Pressable style={styles.connectBanner} onPress={onConnectGoogle} disabled={disabled}>
          <LinearGradient
            colors={["#4285F422", colors.violet + "22"]}
            style={[styles.connectGradient, compact && styles.connectGradientCompact]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
          >
            <Text style={styles.connectGlyph}>G</Text>
            <View style={styles.connectText}>
              <Text style={styles.connectTitle}>
                {compact ? "Connect Google" : "Connect Google Workspace"}
              </Text>
              {!compact && (
                <Text style={styles.connectSub}>Create Docs, Slides & Sheets from chat</Text>
              )}
            </View>
            <Text style={styles.connectArrow}>→</Text>
          </LinearGradient>
        </Pressable>
      )}

      <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="always" contentContainerStyle={styles.actions}>
        {ACTIONS.map((action) => (
          <Pressable
            key={action.id}
            style={[
              styles.chip,
              action.id === "agent" && styles.chipAgent,
              compact && styles.chipCompact,
              disabled && styles.chipDisabled,
            ]}
            onPress={() => handlePress(action.id)}
            disabled={disabled}
          >
            <Text style={styles.chipGlyph}>{action.glyph}</Text>
            {!compact && <Text style={styles.chipLabel}>{action.label}</Text>}
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: 6,
  },
  wrapCompact: {
    gap: 4,
  },
  connectBanner: {
    borderRadius: radius.md,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: colors.border,
  },
  connectGradient: {
    flexDirection: "row",
    alignItems: "center",
    padding: 12,
    gap: 12,
  },
  connectGradientCompact: {
    padding: 10,
    gap: 10,
  },
  connectGlyph: {
    fontSize: 20,
    fontWeight: "700",
    color: "#4285F4",
    width: 32,
    height: 32,
    textAlign: "center",
    lineHeight: 32,
    backgroundColor: "rgba(66,133,244,0.15)",
    borderRadius: 8,
    overflow: "hidden",
  },
  connectText: {
    flex: 1,
  },
  connectTitle: {
    ...typography.bodyBold,
    fontSize: 14,
  },
  connectSub: {
    ...typography.bodySmall,
    marginTop: 2,
  },
  connectArrow: {
    color: colors.textSecondary,
    fontSize: 18,
  },
  actions: {
    gap: 8,
    paddingRight: 8,
  },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    minWidth: 40,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: radius.full,
    backgroundColor: colors.surfaceGlass,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipCompact: {
    minWidth: 32,
    paddingHorizontal: 7,
    paddingVertical: 5,
  },
  chipAgent: {
    borderColor: "rgba(255,107,53,0.45)",
    backgroundColor: colors.emberDim,
  },
  chipDisabled: {
    opacity: 0.5,
  },
  chipGlyph: {
    fontSize: 14,
  },
  chipLabel: {
    ...typography.monoSmall,
    color: colors.text,
  },
});
