import * as Sharing from "expo-sharing";
import { Alert, Linking, Platform, Share } from "react-native";

export interface ParsedDataUri {
  mimeType: string;
  base64: string;
}

export function parseDataUri(uri: string): ParsedDataUri | null {
  const match = uri.match(/^data:([^;]+);base64,(.+)$/);
  if (!match) return null;
  return { mimeType: match[1], base64: match[2] };
}

export function imageExtension(mimeType: string): string {
  if (mimeType.includes("jpeg") || mimeType.includes("jpg")) return "jpg";
  if (mimeType.includes("webp")) return "webp";
  if (mimeType.includes("gif")) return "gif";
  return "png";
}

export function defaultImageFilename(mimeType: string): string {
  return `promptos-image-${Date.now()}.${imageExtension(mimeType)}`;
}

async function writeImageToCache(base64: string, filename: string): Promise<string> {
  const FileSystem = await import("expo-file-system/legacy");
  const dir = FileSystem.cacheDirectory;
  if (!dir) throw new Error("No cache directory");
  const path = `${dir}${filename}`;
  await FileSystem.writeAsStringAsync(path, base64, {
    encoding: FileSystem.EncodingType.Base64,
  });
  return path;
}

export async function openImageUri(uri: string): Promise<void> {
  if (Platform.OS === "web") {
    if (typeof window !== "undefined") {
      window.open(uri, "_blank", "noopener,noreferrer");
    }
    return;
  }

  const supported = await Linking.canOpenURL(uri);
  if (!supported) {
    Alert.alert("Cannot open image", "This image format is not supported on this device.");
    return;
  }
  await Linking.openURL(uri);
}

export async function downloadImageUri(uri: string, filename?: string): Promise<void> {
  const parsed = parseDataUri(uri);
  if (!parsed) {
    Alert.alert("Download unavailable", "Could not read image data.");
    return;
  }

  const name = filename ?? defaultImageFilename(parsed.mimeType);

  if (Platform.OS === "web") {
    if (typeof document === "undefined") return;
    const binary = atob(parsed.base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    const blob = new Blob([bytes], { type: parsed.mimeType });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = name;
    anchor.click();
    URL.revokeObjectURL(url);
    return;
  }

  const path = await writeImageToCache(parsed.base64, name);
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(path, {
      mimeType: parsed.mimeType,
      dialogTitle: name,
    });
    return;
  }
  await Share.share({ url: path, title: name });
}

export async function shareImageUri(uri: string, title?: string): Promise<void> {
  const parsed = parseDataUri(uri);

  if (Platform.OS === "web") {
    if (typeof navigator !== "undefined" && navigator.share && parsed) {
      const binary = atob(parsed.base64);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
      }
      const file = new File([bytes], title ?? defaultImageFilename(parsed.mimeType), {
        type: parsed.mimeType,
      });
      await navigator.share({ files: [file], title: title ?? "Generated image" });
      return;
    }
    await downloadImageUri(uri, title);
    return;
  }

  if (!parsed) {
    await Share.share({ message: uri, title: title ?? "Generated image" });
    return;
  }

  const path = await writeImageToCache(parsed.base64, title ?? defaultImageFilename(parsed.mimeType));
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(path, { mimeType: parsed.mimeType, dialogTitle: title ?? "Share image" });
    return;
  }
  await Share.share({ url: path, title: title ?? "Generated image" });
}
