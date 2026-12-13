import React, { createElement, forwardRef, useEffect, useImperativeHandle, useRef } from "react";
import { View } from "react-native";
import { StudioWorld } from "./avatar";
import type { StudioHandle, StudioProps } from "./Studio3D";

// Web: same editor page in an iframe.
export const Studio3D = forwardRef<StudioHandle, StudioProps>(function Studio3D(p, ref) {
  const frame = useRef<{ contentWindow?: { loadWorld?: (w: StudioWorld) => void } } | null>(null);
  useEffect(() => {
    const on = (e: MessageEvent) => {
      if (e.source === (frame.current?.contentWindow as unknown) && typeof e.data === "string") p.onMessage?.(e.data);
    };
    window.addEventListener("message", on);
    return () => window.removeEventListener("message", on);
  });
  useImperativeHandle(ref, () => ({ loadWorld: (w) => frame.current?.contentWindow?.loadWorld?.(w) }));
  return <View style={{ flex: 1 }}>{createElement("iframe", { ref: frame, src: "/studio.html", style: { border: 0, width: "100%", height: "100%" } })}</View>;
});
