import { useTheme } from "@/src/theme/ThemeProvider";
import { radius } from "@/src/theme/tokens";
import { Ionicons } from "@expo/vector-icons";
import BottomSheet, { BottomSheetBackdrop, BottomSheetView } from "@gorhom/bottom-sheet";
import { forwardRef, useCallback, useMemo } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Text } from "@/src/ui";

export interface QuickAction {
  id: string;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  onPress: () => void;
}

interface QuickActionsSheetProps {
  actions: QuickAction[];
  onClose: () => void;
}

export const QuickActionsSheet = forwardRef<BottomSheet, QuickActionsSheetProps>(
  function QuickActionsSheet({ actions, onClose }, ref) {
    const { colors } = useTheme();
    const snapPoints = useMemo(() => ["42%"], []);

    const renderBackdrop = useCallback(
      (props: React.ComponentProps<typeof BottomSheetBackdrop>) => (
        <BottomSheetBackdrop {...props} disappearsOnIndex={-1} appearsOnIndex={0} />
      ),
      [],
    );

    return (
      <BottomSheet
        ref={ref}
        index={-1}
        snapPoints={snapPoints}
        enablePanDownToClose
        onClose={onClose}
        backdropComponent={renderBackdrop}
        backgroundStyle={{ backgroundColor: colors.bgElevated }}
        handleIndicatorStyle={{ backgroundColor: colors.textMuted }}
        keyboardBehavior="interactive"
        keyboardBlurBehavior="restore"
      >
        <BottomSheetView style={styles.content}>
          <Text variant="headline" style={styles.title}>
            Quick actions
          </Text>
          <View style={styles.grid}>
            {actions.map((action) => (
              <Pressable
                key={action.id}
                onPress={() => {
                  action.onPress();
                  onClose();
                }}
                style={({ pressed }) => [
                  styles.chip,
                  {
                    backgroundColor: pressed ? colors.accentSoft : colors.bgComposer,
                    borderColor: pressed ? colors.accentMuted : colors.borderSubtle,
                  },
                ]}
              >
                <View style={[styles.iconWrap, { backgroundColor: colors.accentSoft }]}>
                  <Ionicons name={action.icon} size={18} color={colors.accent} />
                </View>
                <Text variant="caption">{action.label}</Text>
              </Pressable>
            ))}
          </View>
        </BottomSheetView>
      </BottomSheet>
    );
  },
);

const styles = StyleSheet.create({
  content: {
    padding: 20,
    gap: 16,
  },
  title: {
    marginBottom: 4,
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  chip: {
    width: "47%",
    borderRadius: radius.md,
    borderWidth: 1,
    padding: 14,
    gap: 10,
    minHeight: 84,
  },
  iconWrap: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
});
