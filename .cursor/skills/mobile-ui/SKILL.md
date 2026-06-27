---
name: mobile-ui
description: Builds PromptOS Expo mobile UI — chat-first consumer design with light/dark theme, fixed tab shell, and reusable ui/ primitives. Use when creating screens, components, or Zustand stores in apps/mobile.
---

# PromptOS Mobile UI

## Design

- **Chat-first minimal** — ChatGPT / Claude app aesthetic; chat is the hero
- **Light + dark theme** — `ThemeProvider`, `useTheme()`, semantic colors in `src/theme/`
- **Fixed tab shell** — `AppShell` keeps `TabBar` fixed; panels swap in place via `shellStore`
- **UI primitives** — `src/ui/`: `Screen`, `Text`, `TextField`, `Button`, `Card`, `ListRow`, `Composer`, `TabBar`
- **Icons** — `@expo/vector-icons` (Ionicons), not unicode glyphs
- **Keyboard** — `react-native-keyboard-controller` (`KeyboardProvider`, `KeyboardStickyView` for composer)
- **Bottom sheets** — `@gorhom/bottom-sheet` for quick actions, tool API key entry

## Patterns

- State: Zustand in `src/stores/`
- Theme preference: `themeStore` (`system` | `light` | `dark`)
- API: `src/lib/api.ts` only
- Types: `@promptos/shared`
- SSE: fetch + ReadableStream in `routePrompt`
- StyleSheet-based styling (no NativeWind migration)

## Key Components

`AppShell`, `ChatThread`, `ChatBubble`, `Composer`, `TabBar`, `ToolConnectSheet`, `QuickActionsSheet`, `AgentPlanApproval`, `AgentLiveView`, `SpendChart`

## Deprecated (do not use in new code)

`BottomDock`, `PageShell`, `PanelHeader`, `ScreenHeader`, `PromptInput`, `QuickActionBar`, `AppHeader`, `useKeyboardVisible`

## Layout

- Horizontal padding: `screenPaddingX` (16)
- Scroll padding above tab bar: `useDockScrollPadding()`
- Home composer inset: `useHomeComposerInset()`

## Expo Go

Set `EXPO_PUBLIC_API_URL` to LAN IP (not localhost) on physical devices.
