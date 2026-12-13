import { Image } from "expo-image";
import { useRouter } from "expo-router";
import React, { useEffect, useState } from "react";
import { FlatList, Text, View } from "react-native";
import { Pressable } from "../src/Tap";
import { SafeAreaView } from "react-native-safe-area-context";
import { api } from "../src/api";
import { Header } from "../src/Header";
import { colors } from "../src/theme";

type Note = {
  id: number; type: string; title: string; body: string; isRead: boolean;
  actor: { id: number; username: string; avatarUrl: string | null } | null;
  game: { id: number; title: string; thumbnailUrl: string } | null;
};

export default function Notifications() {
  const router = useRouter();
  const [items, setItems] = useState<Note[] | null>(null);

  useEffect(() => {
    api<{ notifications: Note[] }>("/notifications")
      .then((r) => {
        setItems(r.notifications);
        api("/notifications/read-all", { method: "POST" }).catch(() => {});
      })
      .catch(() => setItems([]));
  }, []);

  const open = (n: Note) => {
    if (n.type === "friend_request") router.push("/friends");
    else if (n.game) router.push(`/game/${n.game.id}`);
  };

  return (
    <SafeAreaView style={{ flex: 1 }}>
      <Header title="Notifications" />
      <FlatList
        data={items ?? []}
        keyExtractor={(n) => String(n.id)}
        contentContainerStyle={{ padding: 16 }}
        ListEmptyComponent={<Text style={{ color: colors.muted }}>{items ? "No notifications yet." : "Loading..."}</Text>}
        renderItem={({ item }) => {
          const pic = item.actor?.avatarUrl ?? item.game?.thumbnailUrl;
          return (
            <Pressable onPress={() => open(item)} style={{ flexDirection: "row", marginBottom: 16, opacity: item.isRead ? 0.7 : 1 }}>
              <Image source={pic ? { uri: pic } : undefined} style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: colors.card }} />
              <View style={{ flex: 1, marginLeft: 12 }}>
                <Text style={{ color: "#fff", fontWeight: "700" }}>{item.title}</Text>
                <Text style={{ color: colors.muted, marginTop: 2 }}>{item.body}</Text>
              </View>
              {!item.isRead ? <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: colors.blue, marginTop: 6 }} /> : null}
            </Pressable>
          );
        }}
      />
    </SafeAreaView>
  );
}
