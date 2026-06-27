import type { WorkspaceLink } from "@promptos/shared";
import * as Haptics from "expo-haptics";
import * as Sharing from "expo-sharing";
import { LinearGradient } from "expo-linear-gradient";
import { Alert, Linking, Platform, Pressable, Share, StyleSheet, Text, View } from "react-native";
import {
  getDocxBase64,
  getPdfBase64,
  isDocxWorkspaceLink,
  isInlineWorkspaceLink,
  isPdfWorkspaceLink,
  workspaceLinkShareText,
} from "../lib/workspaceLink";
import { colors, radius } from "../theme/tokens";
import { typography } from "../theme/typography";

interface WorkspaceLinkCardProps {
  link: WorkspaceLink;
}

const TYPE_LABEL: Record<WorkspaceLink["type"], string> = {
  doc: "Google Doc",
  docx: "Word document",
  slides: "Google Slides",
  sheet: "Google Sheet",
  markdown: "Markdown",
  pdf: "PDF",
};

const TYPE_GLYPH: Record<WorkspaceLink["type"], string> = {
  doc: "📄",
  docx: "📘",
  slides: "📊",
  sheet: "📋",
  markdown: "📝",
  pdf: "📕",
};

async function downloadPdfOnWeb(link: WorkspaceLink, base64: string): Promise<void> {
  if (typeof document === "undefined") return;

  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const blob = new Blob([bytes], { type: "application/pdf" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = link.title.endsWith(".pdf") ? link.title : `${link.title}.pdf`;
  anchor.click();
  URL.revokeObjectURL(url);
}

async function downloadMarkdownOnWeb(link: WorkspaceLink): Promise<void> {
  if (typeof document === "undefined" || !link.content) return;
  const blob = new Blob([link.content], { type: "text/markdown" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = link.title.endsWith(".md") ? link.title : `${link.title}.md`;
  anchor.click();
  URL.revokeObjectURL(url);
}

async function saveFileNative(path: string, mimeType: string, title: string): Promise<void> {
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(path, { mimeType, dialogTitle: title });
    return;
  }
  await Share.share({ url: path, title });
}

async function sharePdfNative(link: WorkspaceLink, base64: string): Promise<void> {
  const FileSystem = await import("expo-file-system/legacy");
  const filename = link.title.endsWith(".pdf") ? link.title : `${link.title}.pdf`;
  const dir = FileSystem.cacheDirectory;
  if (!dir) throw new Error("No cache directory");
  const path = `${dir}${filename}`;
  await FileSystem.writeAsStringAsync(path, base64, {
    encoding: FileSystem.EncodingType.Base64,
  });
  await saveFileNative(path, "application/pdf", link.title);
}

async function shareMarkdownNative(link: WorkspaceLink): Promise<void> {
  const FileSystem = await import("expo-file-system/legacy");
  const filename = link.title.endsWith(".md") ? link.title : `${link.title}.md`;
  const dir = FileSystem.cacheDirectory;
  if (!dir) throw new Error("No cache directory");
  const path = `${dir}${filename}`;
  await FileSystem.writeAsStringAsync(path, link.content ?? "", {
    encoding: FileSystem.EncodingType.UTF8,
  });
  await saveFileNative(path, "text/markdown", link.title);
}

async function shareDocxNative(link: WorkspaceLink, base64: string): Promise<void> {
  const FileSystem = await import("expo-file-system/legacy");
  const filename = link.title.endsWith(".docx") ? link.title : `${link.title}.docx`;
  const dir = FileSystem.cacheDirectory;
  if (!dir) throw new Error("No cache directory");
  const path = `${dir}${filename}`;
  await FileSystem.writeAsStringAsync(path, base64, {
    encoding: FileSystem.EncodingType.Base64,
  });
  await saveFileNative(
    path,
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    link.title,
  );
}

async function downloadDocxOnWeb(link: WorkspaceLink, base64: string): Promise<void> {
  if (typeof document === "undefined") return;
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const blob = new Blob([bytes], {
    type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = link.title.endsWith(".docx") ? link.title : `${link.title}.docx`;
  anchor.click();
  URL.revokeObjectURL(url);
}

export function WorkspaceLinkCard({ link }: WorkspaceLinkCardProps) {
  const inline = isInlineWorkspaceLink(link);
  const isPdf = isPdfWorkspaceLink(link);
  const isDocx = isDocxWorkspaceLink(link);
  const isMarkdown = link.type === "markdown" && Boolean(link.content?.trim());
  const canOpenUrl = Boolean(link.url) && !link.url.startsWith("data:") && !inline;

  const haptic = () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

  const open = async () => {
    haptic();
    if (!canOpenUrl) {
      await share();
      return;
    }
    try {
      const supported = await Linking.canOpenURL(link.url);
      if (!supported) {
        Alert.alert("Cannot open link", "This document URL is not supported on this device.");
        return;
      }
      await Linking.openURL(link.url);
    } catch {
      Alert.alert(
        "Could not open document",
        "Check your connection or connect Google Workspace to create live Docs links.",
      );
    }
  };

  const download = async () => {
    haptic();
    try {
      if (isPdf) {
        const base64 = getPdfBase64(link);
        if (!base64) {
          Alert.alert("PDF unavailable", "Could not read the generated PDF data.");
          return;
        }
        if (Platform.OS === "web") {
          await downloadPdfOnWeb(link, base64);
        } else {
          await sharePdfNative(link, base64);
        }
        return;
      }

      if (isDocx) {
        const base64 = getDocxBase64(link);
        if (!base64) {
          Alert.alert("Word document unavailable", "Could not read the generated document data.");
          return;
        }
        if (Platform.OS === "web") {
          await downloadDocxOnWeb(link, base64);
        } else {
          await shareDocxNative(link, base64);
        }
        return;
      }

      if (isMarkdown) {
        if (Platform.OS === "web") {
          await downloadMarkdownOnWeb(link);
        } else {
          await shareMarkdownNative(link);
        }
        return;
      }

      await share();
    } catch {
      Alert.alert("Could not save file", "Try again or use another device.");
    }
  };

  const share = async () => {
    haptic();
    const text = workspaceLinkShareText(link);
    await Share.share({ message: text, title: link.title, url: canOpenUrl ? link.url : undefined });
  };

  const hint = isPdf || isDocx
    ? "Ready to download or share"
    : canOpenUrl
      ? "Opens in Google Workspace"
      : inline
        ? "Preview — download or share"
        : "Tap an action below";

  return (
    <View style={styles.card}>
      <LinearGradient
        colors={isPdf ? ["#E5393518", colors.surfaceGlass] : ["#4285F418", colors.surfaceGlass]}
        style={styles.gradient}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
      >
        <Text style={styles.glyph}>{TYPE_GLYPH[link.type]}</Text>
        <View style={styles.meta}>
          <Text style={[styles.type, isPdf && styles.typePdf]}>{TYPE_LABEL[link.type]}</Text>
          <Text style={styles.title} numberOfLines={2}>
            {link.title}
          </Text>
          <Text style={styles.previewHint}>{hint}</Text>
        </View>
      </LinearGradient>

      <View style={styles.actions}>
        {canOpenUrl ? (
          <ActionButton label="Open" onPress={() => void open()} primary />
        ) : null}
        {(isPdf || isMarkdown) ? (
          <ActionButton
            label={Platform.OS === "web" ? "Download" : "Save"}
            onPress={() => void download()}
            primary={!canOpenUrl}
          />
        ) : null}
        <ActionButton label="Share" onPress={() => void share()} primary={!canOpenUrl && !isPdf && !isMarkdown} />
      </View>
    </View>
  );
}

function ActionButton({
  label,
  onPress,
  primary = false,
}: {
  label: string;
  onPress: () => void;
  primary?: boolean;
}) {
  return (
    <Pressable
      style={[styles.actionBtn, primary && styles.actionBtnPrimary]}
      onPress={onPress}
    >
      <Text style={[styles.actionText, primary && styles.actionTextPrimary]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    marginTop: 10,
    borderRadius: radius.md,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "rgba(66,133,244,0.35)",
  },
  gradient: {
    flexDirection: "row",
    alignItems: "center",
    padding: 12,
    gap: 12,
  },
  glyph: {
    fontSize: 24,
  },
  meta: {
    flex: 1,
  },
  type: {
    ...typography.label,
    color: "#4285F4",
    marginBottom: 4,
  },
  typePdf: {
    color: "#E53935",
  },
  title: {
    ...typography.bodyBold,
    fontSize: 14,
  },
  previewHint: {
    ...typography.monoSmall,
    color: colors.textMuted,
    marginTop: 4,
  },
  actions: {
    flexDirection: "row",
    gap: 8,
    padding: 10,
    backgroundColor: colors.surfaceGlass,
  },
  actionBtn: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 8,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: "rgba(66,133,244,0.35)",
  },
  actionBtnPrimary: {
    backgroundColor: "rgba(66,133,244,0.15)",
  },
  actionText: {
    ...typography.bodySmall,
    color: colors.textMuted,
  },
  actionTextPrimary: {
    color: "#4285F4",
    fontFamily: typography.bodyBold.fontFamily,
  },
});
