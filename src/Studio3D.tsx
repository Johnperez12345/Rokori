import React, { forwardRef, useImperativeHandle, useRef } from "react";
import { Text, View } from "react-native";
import { WebView } from "react-native-webview";
import { API_BASE, StudioWorld } from "./avatar";

export type StudioHandle = { loadWorld: (w: StudioWorld) => void };
export type StudioProps = { onMessage?: (m: string) => void };

// Native (iOS/Android): the editor is a three.js page (public/studio.html) shown in a WebView.
export const Studio3D = forwardRef<StudioHandle, StudioProps>(function Studio3D(p, ref) {
  const web = useRef<WebView>(null);
  useImperativeHandle(ref, () => ({
    loadWorld: (w) => web.current?.injectJavaScript(`window.loadWorld && window.loadWorld(${JSON.stringify(w)}); true;`),
  }));
  if (!API_BASE) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: 24 }}>
        <Text style={{ color: "#fff", textAlign: "center" }}>EXPO_PUBLIC_API_URL is not set, so the studio can't load. Set the GitHub Actions variable API_URL and rebuild.</Text>
      </View>
    );
  }
  return <WebView ref={web} source={{ uri: `${API_BASE}/studio.html` }} style={{ flex: 1, backgroundColor: "#1d2024" }} javaScriptEnabled domStorageEnabled onMessage={(e) => p.onMessage?.(e.nativeEvent.data)} originWhitelist={["*"]} />;
});
