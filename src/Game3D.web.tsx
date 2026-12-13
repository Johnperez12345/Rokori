import React, { createElement, forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import { View } from "react-native";
import { Game3DHandle, Game3DProps, worldUrl } from "./avatar";

// Web: same 3D page in an iframe.
export const Game3D = forwardRef<Game3DHandle, Game3DProps>(function Game3D(p, ref) {
  const frame = useRef<{ contentWindow?: { setColors?: (c: unknown) => void; setPlayers?: (l: unknown) => void; addChat?: (l: unknown) => void; showChat?: () => void; setWorld?: (w: unknown) => void } } | null>(null);
  const [url] = useState(() => worldUrl(p.mode, p.colors, p.name, p.title, p.chat, p.verified, p.custom));
  useEffect(() => {
    const on = (e: MessageEvent) => {
      if (e.source === (frame.current?.contentWindow as unknown)) p.onMessage?.(e.data);
    };
    window.addEventListener("message", on);
    return () => window.removeEventListener("message", on);
  });
  useImperativeHandle(ref, () => ({
    setColors: (c) => frame.current?.contentWindow?.setColors?.(c),
    setPlayers: (l) => frame.current?.contentWindow?.setPlayers?.(l),
    addChat: (l) => frame.current?.contentWindow?.addChat?.(l),
    setWorld: (w) => frame.current?.contentWindow?.setWorld?.(w),
    showChat: () => frame.current?.contentWindow?.showChat?.(),
  }));
  return (
    <View style={{ flex: 1 }}>
      {createElement("iframe", { ref: frame, src: url, style: { border: 0, width: "100%", height: "100%" }, allow: "fullscreen" })}
    </View>
  );
});
