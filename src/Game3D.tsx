import React, { forwardRef, useImperativeHandle, useRef, useState } from "react";
import { Text, View } from "react-native";
import { WebView } from "react-native-webview";
import { API_BASE, Game3DHandle, Game3DProps, worldUrl } from "./avatar";

// Native (iOS/Android): the 3D world is a three.js page shown in a WebView.
export const Game3D = forwardRef<Game3DHandle, Game3DProps>(function Game3D(p, ref) {
  const web = useRef<WebView>(null);
  const [url] = useState(() => worldUrl(p.mode, p.colors, p.name, p.title, p.chat, p.verified, p.custom));
  useImperativeHandle(ref, () => ({
    setColors: (c) => web.current?.injectJavaScript(`window.setColors && window.setColors(${JSON.stringify(c)}); true;`),
    setPlayers: (list) => web.current?.injectJavaScript(`window.setPlayers && window.setPlayers(${JSON.stringify(list)}); true;`),
    addChat: (lines) => web.current?.injectJavaScript(`window.addChat && window.addChat(${JSON.stringify(lines)}); true;`),
    setWorld: (w) => web.current?.injectJavaScript(`window.setWorld && window.setWorld(${JSON.stringify(w)}); true;`),
    showChat: () => web.current?.injectJavaScript(`window.showChat && window.showChat(); true;`),
  }));
  if (!API_BASE) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: 24 }}>
        <Text style={{ color: "#fff", textAlign: "center" }}>
          EXPO_PUBLIC_API_URL is not set, so the 3D world can't load. Set the GitHub Actions variable API_URL and rebuild.
        </Text>
      </View>
    );
  }
  return <WebView ref={web} source={{ uri: url }} style={{ flex: 1, backgroundColor: "#121214" }} javaScriptEnabled domStorageEnabled onMessage={(e) => p.onMessage?.(e.nativeEvent.data)} originWhitelist={["*"]} />;
});
