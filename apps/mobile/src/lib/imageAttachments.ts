import type { ComposerAttachment } from "@/src/ui/Composer";
import { Alert, Platform } from "react-native";

const MIME_BY_EXT: Record<string, ComposerAttachment["mimeType"]> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  gif: "image/gif",
};

function mimeFromUri(uri: string): ComposerAttachment["mimeType"] {
  const ext = uri.split(".").pop()?.toLowerCase() ?? "";
  return MIME_BY_EXT[ext] ?? "image/jpeg";
}

function parseDataUri(uri: string): ComposerAttachment | null {
  const match = uri.match(/^data:(image\/[a-z+]+);base64,(.+)$/i);
  if (!match) return null;
  const mimeType = match[1] as ComposerAttachment["mimeType"];
  if (!["image/jpeg", "image/png", "image/webp", "image/gif"].includes(mimeType)) return null;
  return { uri, mimeType };
}

function pickImageWeb(): Promise<ComposerAttachment | null> {
  return new Promise((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/jpeg,image/png,image/webp,image/gif";
    input.onchange = () => {
      const file = input.files?.[0];
      if (!file) {
        resolve(null);
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = typeof reader.result === "string" ? reader.result : "";
        const parsed = parseDataUri(dataUrl);
        if (parsed) {
          resolve(parsed);
          return;
        }
        const mimeType =
          file.type.startsWith("image/") &&
          ["image/jpeg", "image/png", "image/webp", "image/gif"].includes(file.type)
            ? (file.type as ComposerAttachment["mimeType"])
            : mimeFromUri(file.name);
        resolve({ uri: dataUrl, mimeType });
      };
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(file);
    };
    input.click();
  });
}

async function pickImageNative(): Promise<ComposerAttachment | null> {
  const ImagePicker = await import("expo-image-picker");

  const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!permission.granted) {
    Alert.alert("Photos", "Allow photo access to attach images to your message.");
    return null;
  }

  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ImagePicker.MediaTypeOptions.Images,
    quality: 0.85,
    allowsMultipleSelection: false,
    base64: true,
  });

  if (result.canceled || !result.assets[0]) return null;

  const asset = result.assets[0];
  const mimeType =
    asset.mimeType?.startsWith("image/") &&
    ["image/jpeg", "image/png", "image/webp", "image/gif"].includes(asset.mimeType)
      ? (asset.mimeType as ComposerAttachment["mimeType"])
      : mimeFromUri(asset.uri);

  const uri = asset.base64 ? `data:${mimeType};base64,${asset.base64}` : asset.uri;

  return { uri, mimeType };
}

export async function pickComposerImage(): Promise<ComposerAttachment | null> {
  if (Platform.OS === "web") {
    return pickImageWeb();
  }
  return pickImageNative();
}
