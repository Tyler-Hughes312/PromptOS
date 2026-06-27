import Constants from "expo-constants";
import { Component, type ComponentType, type ReactNode, useMemo } from "react";
import { ScrollView, View } from "react-native";
import Markdown, { renderRules as defaultRenderRules } from "react-native-markdown-display";
import { useThrottledValue } from "../hooks/useThrottledValue";
import { useTheme } from "../theme/ThemeProvider";
import type { ThemeColors } from "../theme/semantic";
import { createEnrichedMarkdownStyle, createMarkdownDisplayStyles } from "../theme/markdownStyles";
import { Text } from "@/src/ui";

interface FormattedMessageProps {
  content: string;
  isStreaming?: boolean;
  compact?: boolean;
}

type StreamdownComponent = ComponentType<{
  markdown: string;
  flavor?: "commonmark" | "github";
  streamingAnimation?: boolean;
  markdownStyle?: ReturnType<typeof createEnrichedMarkdownStyle>;
  selectable?: boolean;
}>;

let StreamdownText: StreamdownComponent | null = null;
if (Constants.appOwnership !== "expo") {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    StreamdownText = require("react-native-streamdown").StreamdownText as StreamdownComponent;
  } catch {
    StreamdownText = null;
  }
}

interface ErrorBoundaryProps {
  fallback: ReactNode;
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

class MarkdownErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

function StreamingCursor({ colors }: { colors: ThemeColors }) {
  return (
    <Text variant="body" style={{ color: colors.accent, lineHeight: 22 }}>
      ▍
    </Text>
  );
}

function MarkdownFallback({
  content,
  isStreaming,
  compact,
  colors,
}: FormattedMessageProps & { colors: ThemeColors }) {
  const throttledContent = useThrottledValue(content, 120, Boolean(isStreaming));
  const displayContent = isStreaming ? throttledContent : content;

  const styles = useMemo(() => createMarkdownDisplayStyles(compact, colors), [compact, colors]);

  const rules = useMemo(
    () => ({
      ...defaultRenderRules,
      table: (
        node: { key: string },
        children: ReactNode,
        _parent: unknown,
        tableStyles: Record<string, object>,
      ) => (
        <ScrollView
          key={node.key}
          horizontal
          showsHorizontalScrollIndicator={false}
          style={tableStyles._VIEW_SAFE_table as object}
        >
          <View>{children}</View>
        </ScrollView>
      ),
    }),
    [],
  );

  return (
    <>
      <Markdown style={styles} rules={rules}>
        {displayContent}
      </Markdown>
      {isStreaming ? <StreamingCursor colors={colors} /> : null}
    </>
  );
}

function StreamdownRenderer({
  content,
  isStreaming,
  compact,
  colors,
}: FormattedMessageProps & { colors: ThemeColors }) {
  const markdownStyle = useMemo(() => createEnrichedMarkdownStyle(compact, colors), [compact, colors]);

  if (!StreamdownText) {
    return <MarkdownFallback content={content} isStreaming={isStreaming} compact={compact} colors={colors} />;
  }

  return (
    <StreamdownText
      markdown={content}
      flavor="github"
      streamingAnimation={Boolean(isStreaming)}
      markdownStyle={markdownStyle}
      selectable
    />
  );
}

export function FormattedMessage({ content, isStreaming, compact }: FormattedMessageProps) {
  const { colors } = useTheme();

  if (!content.trim()) {
    return null;
  }

  const useStreamdown = StreamdownText !== null;

  if (useStreamdown) {
    return (
      <MarkdownErrorBoundary
        fallback={<MarkdownFallback content={content} isStreaming={isStreaming} compact={compact} colors={colors} />}
      >
        <StreamdownRenderer content={content} isStreaming={isStreaming} compact={compact} colors={colors} />
      </MarkdownErrorBoundary>
    );
  }

  return <MarkdownFallback content={content} isStreaming={isStreaming} compact={compact} colors={colors} />;
}
