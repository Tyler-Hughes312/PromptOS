import type { ToolId } from "@promptos/shared";
import Svg, { Path } from "react-native-svg";
import { StyleSheet, Text, View, type ViewStyle } from "react-native";

type BrandDef = { color: string; path: string; viewBox?: string };

const BRANDS: Partial<Record<ToolId | "google", BrandDef>> = {
  openai: {
    color: "#412991",
    viewBox: "0 0 24 24",
    path: "M22.282 9.821a5.985 5.985 0 0 0-.516-4.91 6.046 6.046 0 0 0-6.51-2.9A6.065 6.065 0 0 0 4.981 4.18a5.985 5.985 0 0 0-3.998 2.9 6.046 6.046 0 0 0 .742 7.097 5.98 5.98 0 0 0 .511 4.911 6.051 6.051 0 0 0 6.515 2.899A5.985 5.985 0 0 0 13.26 24a6.056 6.056 0 0 0 5.772-4.206 5.99 5.99 0 0 0 3.997-2.9 6.056 6.056 0 0 0-.747-7.073zM13.26 22.43a4.476 4.476 0 0 1-2.876-1.04l.141-.081 4.779-2.758a.795.795 0 0 0 .392-.681v-6.737l2.02 1.168a.071.071 0 0 1 .038.052v5.583a4.504 4.504 0 0 1-4.494 4.494zM3.6 18.304a4.47 4.47 0 0 1-.535-3.014l.142.085 4.783 2.759a.771.771 0 0 0 .78 0l5.843-3.369v2.332a.08.08 0 0 1-.033.062L9.74 19.95a4.5 4.5 0 0 1-6.14-1.646zM2.34 7.896a4.485 4.485 0 0 1 2.366-1.973V11.6a.766.766 0 0 0 .388.676l5.815 3.355-2.02 1.168a.076.076 0 0 1-.071 0l-4.83-2.786A4.504 4.504 0 0 1 2.34 7.872zm16.597 3.855l-5.833-3.387L15.119 7.2a.076.076 0 0 1 .071 0l4.83 2.791a4.494 4.494 0 0 1-.676 8.105v-5.678a.79.79 0 0 0-.407-.667zm2.01-3.023l-.141-.085-4.774-2.782a.776.776 0 0 0-.785 0L9.409 9.229V6.897a.066.066 0 0 1 .028-.061l4.83-2.787a4.5 4.5 0 0 1 6.68 4.66zm-12.64 4.135l-2.02-1.164a.08.08 0 0 1-.038-.057V6.955a4.5 4.5 0 0 1 7.375-3.453l-.142.08L8.704 6.338a.795.795 0 0 0-.393.681zm1.876-2.954L12 9.525l2.167 1.258v2.516L12 14.557l-2.167-1.258V9.525z",
  },
  groq: {
    color: "#F55036",
    viewBox: "0 0 24 24",
    path: "M4.736 4.737h3.704v14.526H4.736V4.737zm11.528 0c2.789 0 4.737 1.737 4.737 4.421 0 1.853-.853 3.095-2.295 3.684l3.289 6.421h-3.916l-2.863-5.684h-1.368v5.684h-3.584V4.737h6.0zm.095 2.863h-2.421v3.558h2.421c1.263 0 2.021-.737 2.021-1.779s-.758-1.779-2.021-1.779z",
  },
  anthropic: {
    color: "#CC9B7A",
    viewBox: "0 0 24 24",
    path: "M17.304 3.541h-3.671l6.696 16.918h3.671L17.304 3.541zM6.697 3.541 0 20.459h3.737l1.372-3.645h6.868l1.372 3.645h3.737L9.368 3.541H6.697zm-.279 10.039 2.026-5.387 2.027 5.387H6.418z",
  },
  gemini: {
    color: "#8E75B2",
    viewBox: "0 0 24 24",
    path: "M12 0C5.373 0 0 5.373 0 12s5.373 12 12 12 12-5.373 12-12S18.627 0 12 0zm0 3.6c4.638 0 8.4 3.762 8.4 8.4 0 4.638-3.762 8.4-8.4 8.4-4.638 0-8.4-3.762-8.4-8.4 0-4.638 3.762-8.4 8.4-8.4z",
  },
  perplexity: {
    color: "#1FB8CD",
    viewBox: "0 0 24 24",
    path: "M12 2L2 19.5h4.5L12 11l5.5 8.5H22L12 2zm0 7.3L7.8 17h8.4L12 9.3z",
  },
  mistral: {
    color: "#FF7000",
    viewBox: "0 0 24 24",
    path: "M3 3h4.5v4.5H3V3zm6.75 0H14.25v4.5H9.75V3zm6.75 0H21v4.5h-4.5V3zM3 9.75h4.5v4.5H3v-4.5zm6.75 0H14.25v4.5H9.75v-4.5zm6.75 0H21v4.5h-4.5v-4.5zM3 16.5h4.5V21H3v-4.5zm6.75 0H14.25V21H9.75v-4.5zm6.75 0H21V21h-4.5v-4.5z",
  },
  xai: {
    color: "#FFFFFF",
    viewBox: "0 0 24 24",
    path: "M6.5 3L12 14.5 17.5 3H21l-8 18-8-18h3.5z",
  },
  google: {
    color: "#4285F4",
    viewBox: "0 0 24 24",
    path: "M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z",
  },
};

interface ProviderBrandIconProps {
  brand: ToolId | "google";
  size?: number;
  style?: ViewStyle;
}

export function ProviderBrandIcon({ brand, size = 28, style }: ProviderBrandIconProps) {
  const def = BRANDS[brand];
  if (!def) {
    return (
      <View style={[styles.fallback, { width: size, height: size, borderRadius: size / 2 }, style]}>
        <Text style={[styles.fallbackText, { fontSize: size * 0.38 }]}>
          {brand.slice(0, 1).toUpperCase()}
        </Text>
      </View>
    );
  }

  const iconSize = size * 0.62;
  return (
    <View
      style={[
        styles.wrap,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: `${def.color}22`,
        },
        style,
      ]}
    >
      <Svg width={iconSize} height={iconSize} viewBox={def.viewBox ?? "0 0 24 24"}>
        <Path fill={def.color} d={def.path} />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: "center",
    justifyContent: "center",
  },
  fallback: {
    backgroundColor: "rgba(255,255,255,0.08)",
    alignItems: "center",
    justifyContent: "center",
  },
  fallbackText: {
    fontWeight: "700",
    color: "#E5E7EB",
  },
});
