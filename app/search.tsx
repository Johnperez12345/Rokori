import { Image } from "expo-image";
import { useRouter } from "expo-router";
import React, { useEffect, useState } from "react";
import { FlatList, Text, TextInput, View } from "react-native";
import { Pressable } from "../src/Tap";
import { SafeAreaView } from "react-native-safe-area-context";
import { api, Game } from "../src/api";
import { Header } from "../src/Header";
import { colors } from "../src/theme";

export default function Search() {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [games, setGames] = useState<Game[]>([]);

  useEffect(() => {
    const t = setTimeout(() => {
      api<{ games: Game[] }>(`/games?q=${encodeURIComponent(q.trim())}`).then((r) => setGames(r.games)).catch(() => {});
    }, 300);
    return () => clearTimeout(t);
  }, [q]);

  return (
    <SafeAreaView style={{ flex: 1 }}>
      <Header title="Search" />
      <TextInput value={q} onChangeText={setQ} autoFocus placeholder="Search games" placeholderTextColor={colors.muted}
        style={{ backgroundColor: colors.card, color: "#fff", margin: 16, borderRadius: 12, paddingHorizontal: 14, height: 48, fontSize: 16 }} />
      <FlatList
        data={games}
        keyExtractor={(g) => String(g.id)}
        contentContainerStyle={{ paddingHorizontal: 16 }}
        ListHeaderComponent={<Text style={{ color: colors.muted, marginBottom: 8 }}>{q.trim() ? "Results" : "Popular now"}</Text>}
        ListEmptyComponent={<Text style={{ color: colors.muted, marginTop: 20 }}>No games found.</Text>}
        renderItem={({ item }) => (
          <Pressable onPress={() => router.push(`/game/${item.id}`)} style={{ flexDirection: "row", alignItems: "center", marginBottom: 12 }}>
            <Image source={{ uri: item.thumbnailUrl }} style={{ width: 110, height: 62, borderRadius: 10, backgroundColor: colors.card }} contentFit="cover" />
            <View style={{ flex: 1, marginLeft: 12 }}>
              <Text style={{ color: "#fff", fontWeight: "700", fontSize: 16 }} numberOfLines={1}>{item.title}</Text>
              <Text style={{ color: colors.muted, marginTop: 2 }}>{item.rating}% · {item.playing.toLocaleString()} playing</Text>
            </View>
          </Pressable>
        )}
      />
    </SafeAreaView>
  );
}
