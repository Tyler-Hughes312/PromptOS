import { ModelToggleList } from "@/src/components/ModelToggleList";
import { api } from "@/src/lib/api";
import { useSubscriptionStore } from "@/src/stores";
import { useTheme } from "@/src/theme/ThemeProvider";
import { Button, Text } from "@/src/ui";
import { getProviderSetup, getRoutableModels, TOOL_REGISTRY, type ToolId } from "@promptos/shared";
import BottomSheet, { BottomSheetBackdrop, BottomSheetScrollView } from "@gorhom/bottom-sheet";
import * as Haptics from "expo-haptics";
import { forwardRef, useCallback, useMemo, useState } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { ToolLogo } from "./ToolLogo";

interface ToolConnectSheetProps {
  toolId: ToolId | null;
  isConnected: boolean;
  onClose: () => void;
  onConnectionChange: () => Promise<void>;
  onSetupProvider?: (toolId: ToolId) => void;
}

export const ToolConnectSheet = forwardRef<BottomSheet, ToolConnectSheetProps>(
  function ToolConnectSheet(
    { toolId, isConnected, onClose, onConnectionChange, onSetupProvider },
    ref,
  ) {
    const { colors } = useTheme();
    const subs = useSubscriptionStore();
    const [loading, setLoading] = useState(false);
    const [syncing, setSyncing] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const snapPoints = useMemo(() => ["75%"], []);

    const tool = toolId ? TOOL_REGISTRY[toolId] : null;
    const setup = toolId ? getProviderSetup(toolId) : null;
    const connectedTool = toolId ? subs.tools.find((t) => t.toolId === toolId) : undefined;
    const models = connectedTool?.modelsAvailable ?? tool?.models ?? [];
    const enabledModels = connectedTool?.enabledModels ?? connectedTool?.modelsAvailable ?? models;

    const renderBackdrop = useCallback(
      (props: React.ComponentProps<typeof BottomSheetBackdrop>) => (
        <BottomSheetBackdrop {...props} disappearsOnIndex={-1} appearsOnIndex={0} />
      ),
      [],
    );

    const syncModels = useCallback(async () => {
      if (!toolId || toolId === "local_llama") return;
      setSyncing(true);
      setError(null);
      try {
        const refreshed = await api.refreshSubscriptionModels(toolId);
        subs.setTools(
          subs.tools.map((t) =>
            t.toolId === toolId
              ? {
                  ...t,
                  modelsAvailable: refreshed.modelsAvailable,
                  enabledModels: refreshed.enabledModels,
                }
              : t,
          ),
        );
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not sync models");
      } finally {
        setSyncing(false);
      }
    }, [subs, toolId]);

    const handleSheetChange = useCallback(
      (index: number) => {
        if (index >= 0 && isConnected && toolId && toolId !== "local_llama") {
          void syncModels();
        }
      },
      [isConnected, syncModels, toolId],
    );

    const handleDisconnect = async () => {
      if (!toolId) return;
      setLoading(true);
      try {
        await api.disconnectTool(toolId);
        await onConnectionChange();
        onClose();
      } catch (err) {
        setError(err instanceof Error ? err.message : "Disconnect failed");
      } finally {
        setLoading(false);
      }
    };

    const handleModelToggle = async (model: string, enabled: boolean) => {
      if (!toolId || !connectedTool) return;
      const current = new Set(enabledModels);
      if (enabled) current.add(model);
      else current.delete(model);
      const next = models.filter((m) => current.has(m));
      if (next.length === 0) return;

      setLoading(true);
      setError(null);
      try {
        await subs.updateModels(toolId, next);
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to update models");
      } finally {
        setLoading(false);
      }
    };

    const handleSetup = () => {
      if (!toolId) return;
      onClose();
      onSetupProvider?.(toolId);
    };

    return (
      <BottomSheet
        ref={ref}
        index={-1}
        snapPoints={snapPoints}
        enablePanDownToClose
        onClose={onClose}
        onChange={handleSheetChange}
        backdropComponent={renderBackdrop}
        backgroundStyle={{ backgroundColor: colors.bgElevated }}
        handleIndicatorStyle={{ backgroundColor: colors.textMuted }}
      >
        <BottomSheetScrollView contentContainerStyle={styles.content}>
          {tool && toolId ? (
            <>
              <View style={styles.header}>
                <ToolLogo toolId={toolId} size={40} />
                <View style={styles.headerText}>
                  <Text variant="headline">{tool.name}</Text>
                  <Text variant="caption">
                    {isConnected
                      ? `${getRoutableModels({ modelsAvailable: models, enabledModels }).length} of ${models.length} models enabled`
                      : "Not connected"}
                  </Text>
                </View>
                {isConnected && toolId !== "local_llama" ? (
                  syncing ? (
                    <ActivityIndicator color={colors.accent} size="small" />
                  ) : null
                ) : null}
              </View>

              {isConnected ? (
                <>
                  {toolId !== "local_llama" ? (
                    <Button
                      label={syncing ? "Syncing models…" : "Sync models from provider"}
                      variant="secondary"
                      loading={syncing}
                      onPress={() => void syncModels()}
                    />
                  ) : null}
                  <ModelToggleList
                    models={models}
                    enabledModels={enabledModels}
                    onToggle={(model, enabled) => void handleModelToggle(model, enabled)}
                    disabled={loading || syncing}
                  />
                  {error ? (
                    <Text variant="body" style={{ color: colors.danger }}>
                      {error}
                    </Text>
                  ) : null}
                  <Button label="Disconnect" variant="danger" loading={loading} onPress={() => void handleDisconnect()} />
                </>
              ) : (
                <>
                  <Text variant="bodySecondary">
                    Set up {tool.name} with a guided walkthrough or paste your API key directly.
                  </Text>
                  <Button
                    label={setup ? setup.connectLabel.replace(" & start", "") : "Set up provider"}
                    onPress={handleSetup}
                  />
                </>
              )}
            </>
          ) : null}
        </BottomSheetScrollView>
      </BottomSheet>
    );
  },
);

const styles = StyleSheet.create({
  content: {
    padding: 20,
    gap: 16,
    paddingBottom: 32,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  headerText: {
    flex: 1,
    gap: 2,
  },
});
