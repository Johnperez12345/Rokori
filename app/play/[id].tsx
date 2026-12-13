import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { api } from "../../src/api";
import { AvatarColors, loadColors } from "../../src/avatar";
import { useAuth } from "../../src/auth";
import { Game3D } from "../../src/Game3D";

export default function Play() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { user } = useAuth();
  const insets = useSafeAreaInsets();
  const [colors, setColors] = useState<AvatarColors | null>(null);
  const [title, setTitle] = useState("");

  const [ready, setReady] = useState(false);
  const leave = () => (router.canGoBack() ? router.back() : router.replace("/"));

  useEffect(() => {
    Promise.all([loadColors(), api<{ game: { title: string } }>(`/games/${id}/play`, { method: "POST" }).catch(() => null)]).then(([c, r]) => {
      setTitle(r?.game.title ?? "");
      setColors(c);
    });
  }, [id]);

  return (
    <View style={{ flex: 1, backgroundColor: "#000" }}>
      {colors ? <Game3D mode="play" colors={colors} name={user?.username ?? "Player"} title={title} chat={user?.chatEnabled !== false} verified={user?.verified} onMessage={(m) => { if (m === "leave") leave(); else if (m === "ready") setReady(true); else if (["nav:/chat", "nav:/rokur", "nav:/avatar", "nav:/rokur"].includes(m)) router.replace(m.slice(4) as never); }} /> : <ActivityIndicator color="#fff" style={{ marginTop: 80 }} />}
      {ready ? null : (
      <Pressable
        onPress={leave}
        style={{ position: "absolute", top: insets.top + 8, right: 12, width: 44, height: 44, borderRadius: 22, backgroundColor: "rgba(0,0,0,0.55)", alignItems: "center", justifyContent: "center" }}
      >
        <Ionicons name="close" size={26} color="#fff" />
      </Pressable>
      )}
    </View>
  );
}
