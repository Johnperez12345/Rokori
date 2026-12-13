import { Image } from "expo-image";
import { useFocusEffect, useRouter } from "expo-router";
import React, { useCallback, useState } from "react";
import { FlatList, Text, View } from "react-native";
import { Pressable } from "../../src/Tap";
import { SafeAreaView } from "react-native-safe-area-context";
import { api, Friend } from "../../src/api";
import { useBadges } from "../../src/badges";
import { colors } from "../../src/theme";

type Convo = { user: Friend; lastMessage: { body: string; fromMe: boolean } | null; unread: number };

export default function Chat() {
  const router = useRouter();
  const [items, setItems] = useState<Convo[] | null>(null);
  const [enabled, setEnabled] = useState(true);
  const { refresh: refreshBadges } = useBadges();

  // Load when the tab opens, then keep checking so new messages (and their blue badge) appear on their own.
  useFocusEffect(
    useCallback(() => {
      const load = () =>
        api<{ chatEnabled: boolean; conversations: Convo[] }>("/conversations")
          .then((r) => {
            setEnabled(r.chatEnabled);
            setItems(r.conversations);
          })
          .catch(() => setItems((old) => old ?? []));
      load();
      refreshBadges();
      const t = setInterval(() => {
        load();
        refreshBadges();
      }, 5000);
      return () => clearInterval(t);
    }, [refreshBadges]),
  );

  return (
    <SafeAreaView style={{ flex: 1 }} edges={["top"]}>
      <Text style={{ color: "#fff", fontSize: 28, fontWeight: "800", padding: 16 }}>Chat</Text>
      {!enabled ? <Text style={{ color: colors.muted, paddingHorizontal: 16 }}>Chat is turned off for accounts under 13.</Text> : null}
      <FlatList
        data={items ?? []}
        keyExtractor={(c) => String(c.user.id)}
        contentContainerStyle={{ paddingHorizontal: 16 }}
        ListEmptyComponent={enabled ? <Text style={{ color: colors.muted }}>{items ? "No conversations yet. Add some friends!" : "Loading..."}</Text> : null}
        renderItem={({ item }) => (
          <Pressable onPress={() => router.push(`/thread/${item.user.id}`)} style={{ flexDirection: "row", alignItems: "center", marginBottom: 16 }}>
            <View>
              <Image source={item.user.avatarUrl ? { uri: item.user.avatarUrl } : undefined} style={{ width: 54, height: 54, borderRadius: 27, backgroundColor: colors.card }} />
              {item.user.isOnline ? <View style={{ position: "absolute", right: 0, bottom: 0, width: 14, height: 14, borderRadius: 7, backgroundColor: colors.green, borderWidth: 2, borderColor: colors.bg }} /> : null}
            </View>
            <View style={{ flex: 1, marginLeft: 12 }}>
              <Text style={{ color: "#fff", fontWeight: "700", fontSize: 16 }}>{item.user.username}</Text>
              <Text style={{ color: colors.muted, marginTop: 2 }} numberOfLines={1}>{item.lastMessage ? `${item.lastMessage.fromMe ? "You: " : ""}${item.lastMessage.body}` : "Say hi!"}</Text>
            </View>
            {item.unread > 0 ? (
              <View style={{ backgroundColor: colors.blue, borderRadius: 11, minWidth: 22, height: 22, alignItems: "center", justifyContent: "center", paddingHorizontal: 5 }}>
                <Text style={{ color: "#fff", fontSize: 12, fontWeight: "700" }}>{item.unread}</Text>
              </View>
            ) : null}
          </Pressable>
        )}
      />
    </SafeAreaView>
  );
}
