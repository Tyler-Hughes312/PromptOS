import { useShellStore, type ShellTab } from "@/src/stores/shellStore";
import { useTheme } from "@/src/theme/ThemeProvider";
import { screenPaddingX } from "@/src/theme/layout";
import { AppIcon } from "./AppIcon";
import * as Haptics from "expo-haptics";
import { Pressable, StyleSheet, View, Platform, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Text } from "./Text";

interface TabBarProps {
  connectedCount: number;
  runningMissionCount?: number;
}

const TABS: Array<{
  id: ShellTab;
  label: string;
  icon: keyof typeof import("@expo/vector-icons").Ionicons.glyphMap;
  iconActive: keyof typeof import("@expo/vector-icons").Ionicons.glyphMap;
}> = [
  { id: "home", label: "Chat", icon: "chatbubble-outline", iconActive: "chatbubble" },
  { id: "tools", label: "Tools", icon: "grid-outline", iconActive: "grid" },
  { id: "spend", label: "Usage", icon: "bar-chart-outline", iconActive: "bar-chart" },
  { id: "agent", label: "Agent", icon: "compass-outline", iconActive: "compass" },
  { id: "settings", label: "Profile", icon: "person-outline", iconActive: "person" },
];

export function TabBar({ connectedCount, runningMissionCount = 0 }: TabBarProps) {
  const { colors } = useTheme();
  const activeTab = useShellStore((s) => s.activeTab);
  const setActiveTab = useShellStore((s) => s.setActiveTab);
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const isWideWeb = Platform.OS === "web" && width >= 900;

  const handlePress = (tab: ShellTab) => {
    Haptics.selectionAsync();
    setActiveTab(tab);
  };

  return (
    <View
      style={[
        isWideWeb ? styles.outerWide : styles.outer,
        {
          backgroundColor: colors.bgTabBar,
          borderTopColor: colors.borderSubtle,
          borderRightColor: colors.borderSubtle,
          paddingBottom: isWideWeb ? Math.max(insets.bottom, 16) : Math.max(insets.bottom, 8),
        },
      ]}
    >
      {TABS.map((tab) => {
        const active = activeTab === tab.id;
        const showBadge =
          (tab.id === "tools" && connectedCount > 0) ||
          (tab.id === "agent" && runningMissionCount > 0);
        const badgeCount = tab.id === "tools" ? connectedCount : runningMissionCount;
        return (
          <Pressable
            key={tab.id}
            style={[styles.item, isWideWeb && styles.itemWide]}
            onPress={() => handlePress(tab.id)}
          >
            <View
              style={[
                styles.iconWrap,
                active && { backgroundColor: colors.accentSoft },
              ]}
            >
              <AppIcon
                name={active ? tab.iconActive : tab.icon}
                size={21}
                color={active ? colors.accent : colors.textMuted}
              />
              {showBadge ? (
                <View style={[styles.badge, { backgroundColor: colors.accent }]}>
                  <Text variant="captionMuted" style={styles.badgeText}>
                    {badgeCount > 9 ? "9+" : badgeCount}
                  </Text>
                </View>
              ) : null}
            </View>
            <Text
              variant="captionMuted"
              style={{
                color: active ? colors.accent : colors.textMuted,
                fontSize: 11,
                fontWeight: active ? "600" : "400",
              }}
            >
              {tab.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  outer: {
    flexDirection: "row",
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 6,
    paddingHorizontal: screenPaddingX - 10,
  },
  outerWide: {
    width: 88,
    borderTopWidth: 0,
    borderRightWidth: StyleSheet.hairlineWidth,
    paddingTop: 16,
    paddingHorizontal: 8,
    flexDirection: "column",
    justifyContent: "flex-start",
    gap: 4,
    flex: 0,
  },
  item: {
    flex: 1,
    alignItems: "center",
    gap: 3,
    paddingVertical: 4,
  },
  itemWide: {
    flex: 0,
    width: "100%",
    minHeight: 56,
    justifyContent: "center",
  },
  iconWrap: {
    width: 44,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  badge: {
    position: "absolute",
    top: -2,
    right: 2,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 4,
  },
  badgeText: {
    color: "#FFFFFF",
    fontSize: 9,
    fontWeight: "700",
  },
});
