import { Asset } from "expo-asset";
import { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import { WebView } from "react-native-webview";
import {
  handleLocalLlamaWebViewMessage,
  setLocalLlamaWebViewRef,
} from "@/src/lib/localLlama/expoGoBridge";
import { isExpoGo } from "@/src/lib/localLlama/runtime";

export function LocalLlamaWebViewHost() {
  const [html, setHtml] = useState<string | null>(null);

  useEffect(() => {
    if (!isExpoGo()) return;
    void (async () => {
      const asset = Asset.fromModule(require("../../assets/local-llama/expo-go-runner.html"));
      await asset.downloadAsync();
      const uri = asset.localUri ?? asset.uri;
      if (!uri) return;
      const res = await fetch(uri);
      setHtml(await res.text());
    })();
  }, []);

  if (!isExpoGo() || !html) return null;

  return (
    <View pointerEvents="none" style={styles.host}>
      <WebView
        ref={(ref) => setLocalLlamaWebViewRef(ref)}
        originWhitelist={["*"]}
        source={{ html, baseUrl: "https://promptos.local" }}
        onMessage={(event) => handleLocalLlamaWebViewMessage(event.nativeEvent.data)}
        javaScriptEnabled
        domStorageEnabled
        allowFileAccess
        allowsInlineMediaPlayback
        mediaPlaybackRequiresUserAction={false}
        setSupportMultipleWindows={false}
        style={styles.webview}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  host: {
    position: "absolute",
    width: 1,
    height: 1,
    opacity: 0,
    overflow: "hidden",
  },
  webview: {
    width: 1,
    height: 1,
  },
});
