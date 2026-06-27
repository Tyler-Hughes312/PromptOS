import { api } from "@/src/lib/api";
import {
  DEFAULT_LOCAL_MODEL,
  getModelStorageInfo,
  isExpoGo,
  isLocalLlamaSupported,
  isModelDownloaded,
  LOCAL_LLAMA_MODELS,
  type LocalLlamaModelId,
  type ModelStorageInfo,
} from "@/src/lib/localLlama";
import { getOfflineLocalEnabled, setOfflineLocalEnabled } from "@/src/lib/localLlama/offline";
import { useLocalLlamaStore } from "@/src/stores/localLlamaStore";
import { useSubscriptionStore } from "@/src/stores";
import { ModelToggleList } from "@/src/components/ModelToggleList";
import { useTheme } from "@/src/theme/ThemeProvider";
import { radius } from "@/src/theme/tokens";
import { Button, Text } from "@/src/ui";
import * as Haptics from "expo-haptics";
import { useEffect, useState } from "react";
import { Alert, Platform, Pressable, StyleSheet, Switch, View } from "react-native";
import Animated, { FadeIn, Layout } from "react-native-reanimated";
import { Ionicons } from "@expo/vector-icons";

interface ConnectLocalLlamaCardProps {
  isConnected: boolean;
  onConnectionChange: () => Promise<void>;
  fullWidth?: boolean;
}

export function ConnectLocalLlamaCard({
  isConnected,
  onConnectionChange,
  fullWidth,
}: ConnectLocalLlamaCardProps) {
  const { colors } = useTheme();
  const llama = useLocalLlamaStore();
  const subs = useSubscriptionStore();
  const localTool = subs.tools.find((t) => t.toolId === "local_llama");
  const [expanded, setExpanded] = useState(false);
  const [selectedModel, setSelectedModel] = useState<LocalLlamaModelId>(DEFAULT_LOCAL_MODEL);
  const [modelReady, setModelReady] = useState(false);
  const [storageInfo, setStorageInfo] = useState<ModelStorageInfo | null>(null);
  const [offlineLocalEnabled, setOfflineLocalEnabledState] = useState(false);
  const localSupported = isLocalLlamaSupported();
  const usingExpoGo = isExpoGo();

  useEffect(() => {
    if (!localSupported) {
      setModelReady(false);
      setStorageInfo(null);
      return;
    }
    void isModelDownloaded(selectedModel).then(setModelReady);
    void getModelStorageInfo(selectedModel).then(setStorageInfo);
    void getOfflineLocalEnabled().then(setOfflineLocalEnabledState);
  }, [selectedModel, llama.downloadProgress, llama.isDeleting, localSupported]);

  const handleDownloadAndConnect = async () => {
    setExpanded(true);
    try {
      await llama.download(selectedModel);
      await api.connectLocalTool(selectedModel);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      await onConnectionChange();
    } catch (err) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      throw err;
    }
  };

  const handleConnectExisting = async () => {
    try {
      await api.connectLocalTool(selectedModel);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      await onConnectionChange();
    } catch (err) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      throw err;
    }
  };

  const handleDisconnect = async () => {
    await api.disconnectTool("local_llama");
    await onConnectionChange();
  };

  const handleOfflineToggle = async (enabled: boolean) => {
    setOfflineLocalEnabledState(enabled);
    await setOfflineLocalEnabled(enabled);
  };

  const handleDeleteModel = () => {
    Alert.alert(
      "Delete on-device model?",
      usingExpoGo
        ? "This removes PromptOS’s record of the model and unloads it from memory. Expo Go may keep cached model data until you clear the app cache in iOS Settings."
        : "This permanently deletes the model file from your phone and frees storage. You can download it again later.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: () => {
            void (async () => {
              try {
                if (isConnected) await api.disconnectTool("local_llama");
                await llama.remove(selectedModel);
                setModelReady(false);
                setStorageInfo(null);
                Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                await onConnectionChange();
              } catch {
                Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
              }
            })();
          },
        },
      ],
    );
  };

  const spec = LOCAL_LLAMA_MODELS[selectedModel];
  const isBusy = llama.isDownloading || llama.isConnecting || llama.isDeleting;

  return (
    <Animated.View
      layout={Layout.springify()}
      style={[
        styles.card,
        fullWidth && styles.cardFull,
        {
          backgroundColor: colors.bgElevated,
          borderColor: isConnected ? colors.success : colors.borderSubtle,
        },
      ]}
    >
      <Pressable onPress={() => setExpanded(!expanded)} style={styles.header}>
        <View style={[styles.iconWrap, { backgroundColor: colors.accentSoft }]}>
          <Text variant="body">🦙</Text>
        </View>
        <View style={styles.info}>
          <Text variant="headline">On-Device Llama</Text>
          <Text variant="caption" numberOfLines={1}>
            Runs on your iPhone · Free
          </Text>
        </View>
        {isConnected ? (
          <View style={[styles.badge, { backgroundColor: colors.successSoft, borderColor: colors.success }]}>
            <View style={[styles.badgeDot, { backgroundColor: colors.success }]} />
            <Text variant="captionMuted" style={{ color: colors.success }}>
              Local
            </Text>
          </View>
        ) : (
          <Ionicons name={expanded ? "chevron-up" : "chevron-down"} size={18} color={colors.textMuted} />
        )}
      </Pressable>

      {expanded && !isConnected ? (
        <Animated.View entering={FadeIn.duration(200)} style={styles.form}>
          {!localSupported ? (
            <Text variant="caption" style={{ color: colors.warning }}>
              {Platform.OS === "web"
                ? "On-device Llama is not available on web. Use the mobile app to run models locally."
                : "On-device Llama is available on iOS and Android only."}
            </Text>
          ) : null}
          {usingExpoGo ? (
            <Text variant="captionMuted">
              Expo Go downloads the model in a secure WebView. First load can take a few minutes on Wi‑Fi.
            </Text>
          ) : null}

          <Text variant="caption">Model</Text>
          {(Object.keys(LOCAL_LLAMA_MODELS) as LocalLlamaModelId[]).map((id) => {
            const model = LOCAL_LLAMA_MODELS[id];
            const active = selectedModel === id;
            return (
              <Pressable
                key={id}
                style={[
                  styles.modelOption,
                  {
                    borderColor: active ? colors.accent : colors.borderSubtle,
                    backgroundColor: active ? colors.accentSoft : colors.bgComposer,
                  },
                ]}
                onPress={() => setSelectedModel(id)}
              >
                <Text variant="body">{model.label}</Text>
                <Text variant="captionMuted">
                  {model.sizeLabel} · {model.recommendedRamGb} GB RAM recommended
                </Text>
              </Pressable>
            );
          })}

          {llama.isDownloading ? (
            <View style={styles.progressWrap}>
              <View style={[styles.progressTrack, { backgroundColor: colors.borderSubtle }]}>
                <View
                  style={[
                    styles.progressFill,
                    { width: `${Math.round(llama.downloadProgress * 100)}%`, backgroundColor: colors.accent },
                  ]}
                />
              </View>
              <Text variant="captionMuted">
                Downloading {spec.filename}… {Math.round(llama.downloadProgress * 100)}%
              </Text>
            </View>
          ) : null}

          {llama.error ? (
            <Text variant="caption" style={{ color: colors.danger }}>
              {llama.error}
            </Text>
          ) : null}

          <Button
            label={modelReady ? "Connect on-device Llama" : `Download & connect (${spec.sizeLabel})`}
            loading={isBusy}
            disabled={!localSupported}
            onPress={() => void (modelReady ? handleConnectExisting() : handleDownloadAndConnect())}
          />
        </Animated.View>
      ) : null}

      {isConnected && expanded && localTool ? (
        <Animated.View entering={FadeIn.duration(200)} style={styles.form}>
          <ModelToggleList
            models={localTool.modelsAvailable}
            enabledModels={localTool.enabledModels ?? localTool.modelsAvailable}
            onToggle={(model, enabled) => {
              const current = new Set(localTool.enabledModels ?? localTool.modelsAvailable);
              if (enabled) current.add(model);
              else current.delete(model);
              const next = localTool.modelsAvailable.filter((m) => current.has(m));
              if (next.length === 0) return;
              void subs.updateModels("local_llama", next);
            }}
          />
        </Animated.View>
      ) : null}

      {(modelReady || isConnected) && expanded ? (
        <Animated.View entering={FadeIn.duration(200)} style={styles.form}>
          <View style={[styles.offlineRow, { borderColor: colors.borderSubtle, backgroundColor: colors.bgComposer }]}>
            <View style={styles.offlineText}>
              <Text variant="body">Use when offline</Text>
              <Text variant="captionMuted">
                Chat with on-device Llama when the API is unreachable — no cloud needed
              </Text>
            </View>
            <Switch
              value={offlineLocalEnabled}
              onValueChange={(value) => void handleOfflineToggle(value)}
              trackColor={{ false: colors.borderSubtle, true: colors.accentMuted }}
              thumbColor={offlineLocalEnabled ? colors.accent : colors.textMuted}
            />
          </View>

          {storageInfo ? (
            <View style={[styles.storageBox, { borderColor: colors.borderSubtle, backgroundColor: colors.bgComposer }]}>
              <Text variant="caption">Stored on this device</Text>
              <Text variant="body">{storageInfo.filename}</Text>
              <Text variant="captionMuted">{storageInfo.locationLabel}</Text>
              {storageInfo.filePath ? (
                <Text variant="captionMuted" selectable>
                  {storageInfo.filePath}
                </Text>
              ) : null}
              {storageInfo.sizeLabel ? (
                <Text variant="captionMuted">Size: {storageInfo.sizeLabel}</Text>
              ) : null}
            </View>
          ) : null}

          <Button
            label={llama.isDeleting ? "Deleting model…" : "Delete downloaded model"}
            variant="danger"
            loading={llama.isDeleting}
            disabled={!modelReady || isBusy}
            onPress={handleDeleteModel}
          />
        </Animated.View>
      ) : null}

      {isConnected ? (
        <Pressable onPress={() => void handleDisconnect()} style={[styles.disconnect, { borderTopColor: colors.borderSubtle }]}>
          <Text variant="caption" style={{ color: colors.danger }}>
            Disconnect
          </Text>
        </Pressable>
      ) : null}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.lg,
    borderWidth: 1,
    width: 260,
    overflow: "hidden",
  },
  cardFull: { width: "100%" },
  header: {
    flexDirection: "row",
    alignItems: "center",
    padding: 16,
  },
  iconWrap: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: "center",
    justifyContent: "center",
  },
  info: { flex: 1, marginLeft: 12, gap: 2 },
  badge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.full,
    borderWidth: 1,
  },
  badgeDot: {
    width: 5,
    height: 5,
    borderRadius: 3,
  },
  form: { padding: 16, paddingTop: 0, gap: 8 },
  modelOption: {
    borderRadius: radius.sm,
    borderWidth: 1,
    padding: 12,
    gap: 2,
  },
  progressWrap: { gap: 6, marginTop: 4 },
  progressTrack: {
    height: 4,
    borderRadius: 2,
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
  },
  offlineRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 12,
    borderRadius: radius.sm,
    borderWidth: 1,
    gap: 12,
  },
  offlineText: {
    flex: 1,
    gap: 2,
  },
  storageBox: {
    borderRadius: radius.sm,
    borderWidth: 1,
    padding: 12,
    gap: 4,
  },
  disconnect: {
    padding: 12,
    alignItems: "center",
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
