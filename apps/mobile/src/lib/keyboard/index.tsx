import { isExpoGo } from "@/src/lib/localLlama/runtime";
import type { ReactNode } from "react";
import { KeyboardAvoidingView, Platform, StyleSheet, View } from "react-native";

type KeyboardStickyOffset = {
  closed?: number;
  opened?: number;
};

type KeyboardProviderProps = {
  children: ReactNode;
};

type KeyboardStickyViewProps = {
  children: ReactNode;
  offset?: KeyboardStickyOffset;
};

/** Expo Go has no native keyboard-controller module — passthrough with RN fallbacks. */
export function KeyboardProvider({ children }: KeyboardProviderProps) {
  if (isExpoGo()) {
    return children;
  }

  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { KeyboardProvider: NativeProvider } = require("react-native-keyboard-controller") as {
    KeyboardProvider: (props: KeyboardProviderProps) => ReactNode;
  };

  return <NativeProvider>{children}</NativeProvider>;
}

export function KeyboardStickyView({ children, offset: _offset }: KeyboardStickyViewProps) {
  if (isExpoGo()) {
    return <View>{children}</View>;
  }

  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { KeyboardStickyView: NativeStickyView } = require("react-native-keyboard-controller") as {
    KeyboardStickyView: (props: KeyboardStickyViewProps) => ReactNode;
  };

  return <NativeStickyView offset={_offset}>{children}</NativeStickyView>;
}

/** Shrinks chat content above the composer when the keyboard opens. */
export function ChatKeyboardAvoidingView({ children }: { children: ReactNode }) {
  if (isExpoGo()) {
    if (Platform.OS === "ios") {
      return (
        <KeyboardAvoidingView behavior="padding" style={styles.flex} keyboardVerticalOffset={0}>
          {children}
        </KeyboardAvoidingView>
      );
    }
    return <View style={styles.flex}>{children}</View>;
  }

  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { KeyboardAvoidingView: NativeAvoidingView } = require("react-native-keyboard-controller") as {
    KeyboardAvoidingView: (props: {
      children: ReactNode;
      behavior?: "padding" | "height" | "position" | "translate-with-padding";
      style?: object;
    }) => ReactNode;
  };

  return (
    <NativeAvoidingView behavior="padding" style={styles.flex}>
      {children}
    </NativeAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
    minHeight: 0,
  },
});
