import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { useFocusEffect, useRouter } from "expo-router";
import React, { useCallback, useState } from "react";
import { ActivityIndicator, FlatList, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { api } from "../../src/api";
import { Header } from "../../src/Header";
import { Pressable } from "../../src/Tap";
import { colors } from "../../src/theme";

export type StudioGame = { id: number; title: string; description: string; published: boolean; serverSize: number; thumbnailUrl: string; visits: number; parts: number };

export default function Studio() {
  const router = useRouter();
  const [items, setItems] = useState<StudioGame[] | null>(null);
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useFocusEffect(
    useCallback(() => {
      api<{ games: StudioGame[] }>("/studio/games").then((r) => setItems(r.games)).catch((e) => setError(e instanceof Error ? e.message : "Something went wrong."));
    }, []),
  );

  const create = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const r = await api<{ game: StudioGame }>("/studio/games", { method: "POST", body: { title: name } });
      setName("");
      router.push(`/studio/${r.game.id}` as never);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
    }
    setBusy(false);
  };

  return (
    <SafeAreaView style={{ flex: 1 }}>
      <Header title="Rokori Studio" />
      <View style={{ padding: 16, gap: 10 }}>
        <Text style={{ color: colors.muted }}>Build your own 3D game, test it, and publish it for everyone to play.</Text>
        <View style={{ flexDirection: "row", gap: 8 }}>
          <TextInput value={name} onChangeText={setName} onSubmitEditing={create} placeholder="Name your new game" placeholderTextColor={colors.muted} maxLength={40}
            style={{ flex: 1, backgroundColor: colors.card, color: "#fff", borderRadius: 12, paddingHorizontal: 14, height: 48 }} />
          <Pressable onPress={create} style={{ backgroundColor: colors.green, borderRadius: 12, paddingHorizontal: 18, height: 48, alignItems: "center", justifyContent: "center", flexDirection: "row", gap: 6 }}>
            {busy ? <ActivityIndicator color="#fff" /> : <Ionicons name="add" size={22} color="#fff" />}
            <Text style={{ color: "#fff", fontWeight: "800" }}>Create</Text>
          </Pressable>
        </View>
        {error ? <Text style={{ color: colors.red }}>{error}</Text> : null}
      </View>
      <FlatList
        data={items ?? []}
        keyExtractor={(g) => String(g.id)}
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 30, gap: 10 }}
        ListEmptyComponent={<Text style={{ color: colors.muted, textAlign: "center", marginTop: 30 }}>{items ? "No games yet. Name one above and tap Create!" : "Loading..."}</Text>}
        renderItem={({ item }) => (
          <Pressable onPress={() => router.push(`/studio/${item.id}` as never)} style={{ flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: colors.card, borderRadius: 14, padding: 10 }}>
            <Image source={{ uri: item.thumbnailUrl }} style={{ width: 64, height: 64, borderRadius: 10 }} contentFit="cover" />
            <View style={{ flex: 1 }}>
              <Text style={{ color: "#fff", fontWeight: "800", fontSize: 16 }} numberOfLines={1}>{item.title}</Text>
              <Text style={{ color: colors.muted, marginTop: 2 }}>{item.parts} parts · {item.visits} visits</Text>
            </View>
            <View style={{ backgroundColor: item.published ? colors.green : "#393b3d", borderRadius: 8, paddingHorizontal: 10, paddingVertical: 4 }}>
              <Text style={{ color: "#fff", fontWeight: "700", fontSize: 12 }}>{item.published ? "Published" : "Draft"}</Text>
            </View>
          </Pressable>
        )}
      />
    </SafeAreaView>
  );
}
