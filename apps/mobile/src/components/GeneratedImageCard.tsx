import { downloadImageUri, openImageUri, shareImageUri } from "@/src/lib/imageActions";
import { useTheme } from "@/src/theme/ThemeProvider";
import { radius } from "@/src/theme/tokens";
import { Text } from "@/src/ui";
import * as Haptics from "expo-haptics";
import { useState } from "react";
import {
  Image,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  View,
} from "react-native";

interface GeneratedImageCardProps {
  imageUri: string;
  title?: string;
}

export function GeneratedImageCard({ imageUri, title = "Generated image" }: GeneratedImageCardProps) {
  const { colors } = useTheme();
  const [fullscreen, setFullscreen] = useState(false);

  const runAction = async (action: () => Promise<void>) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    try {
      await action();
    } catch {
      // user cancelled share sheet
    }
  };

  return (
    <>
      <View
        style={[
          styles.frame,
          { backgroundColor: colors.bgElevated, borderColor: colors.borderSubtle },
        ]}
      >
        <Pressable onPress={() => setFullscreen(true)} accessibilityRole="button" accessibilityLabel="Open image fullscreen">
          <Image source={{ uri: imageUri }} style={styles.image} resizeMode="contain" />
        </Pressable>

        <View style={[styles.actions, { borderTopColor: colors.borderSubtle }]}>
          <ActionButton
            label="Open"
            colors={colors}
            onPress={() => void runAction(async () => {
              if (Platform.OS === "web") {
                await openImageUri(imageUri);
              } else {
                setFullscreen(true);
              }
            })}
          />
          <ActionButton
            label={Platform.OS === "web" ? "Download" : "Save"}
            colors={colors}
            onPress={() => void runAction(() => downloadImageUri(imageUri, title))}
          />
          <ActionButton
            label="Share"
            colors={colors}
            onPress={() => void runAction(() => shareImageUri(imageUri, title))}
          />
        </View>
      </View>

      <Modal visible={fullscreen} transparent animationType="fade" onRequestClose={() => setFullscreen(false)}>
        <Pressable style={styles.backdrop} onPress={() => setFullscreen(false)}>
          <Image source={{ uri: imageUri }} style={styles.fullscreenImage} resizeMode="contain" />
          <View style={styles.fullscreenBar}>
            <Text variant="caption" style={{ color: "#fff" }}>
              Tap anywhere to close
            </Text>
            <View style={styles.fullscreenActions}>
              <ActionButton
                label={Platform.OS === "web" ? "Download" : "Save"}
                colors={{ accent: "#fff", borderSubtle: "rgba(255,255,255,0.35)" }}
                onPress={() => void runAction(() => downloadImageUri(imageUri, title))}
                light
              />
              <ActionButton
                label="Share"
                colors={{ accent: "#fff", borderSubtle: "rgba(255,255,255,0.35)" }}
                onPress={() => void runAction(() => shareImageUri(imageUri, title))}
                light
              />
            </View>
          </View>
        </Pressable>
      </Modal>
    </>
  );
}

function ActionButton({
  label,
  colors,
  onPress,
  light = false,
}: {
  label: string;
  colors: { accent: string; borderSubtle: string };
  onPress: () => void;
  light?: boolean;
}) {
  return (
    <Pressable
      style={[
        styles.actionBtn,
        { borderColor: colors.borderSubtle, backgroundColor: light ? "rgba(255,255,255,0.12)" : "transparent" },
      ]}
      onPress={onPress}
    >
      <Text variant="caption" style={{ color: light ? "#fff" : colors.accent }}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  frame: {
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: "hidden",
  },
  image: {
    width: "100%",
    minHeight: 220,
    maxHeight: 420,
  },
  actions: {
    flexDirection: "row",
    gap: 8,
    padding: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  actionBtn: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 8,
    borderRadius: radius.sm,
    borderWidth: 1,
  },
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.92)",
    justifyContent: "center",
    padding: 16,
  },
  fullscreenImage: {
    width: "100%",
    height: "75%",
  },
  fullscreenBar: {
    position: "absolute",
    bottom: 40,
    left: 16,
    right: 16,
    gap: 12,
    alignItems: "center",
  },
  fullscreenActions: {
    flexDirection: "row",
    gap: 8,
    width: "100%",
  },
});
