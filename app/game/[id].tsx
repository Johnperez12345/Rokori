import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { api, Friend } from "../../src/api";
import { Header } from "../../src/Header";
import { colors } from "../../src/theme";

type GameFull = { id: number; title: string; creator: string; genre: string; description: string; thumbnailUrl: string; rating: number; likes: number; dislikes: number; playing: number; visits: number };
type Detail = {
  game: GameFull;
  myVote: "up" | "down" | null;
  friendsPlaying: Friend[];
  comments: { id: number; body: string | null; liked: boolean; user: { id: number; username: string; avatarUrl: string | null } }[];
};

export default function GameDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const [d, setD] = useState<Detail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [text, setText] = useState("");

  const load = useCallback(async () => {
    try {
      setD(await api<Detail>(`/games/${id}`));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
    }
  }, [id]);
  useEffect(() => {
    load();
  }, [load]);

  const rate = async (liked: boolean, comment?: string) => {
    try {
      await api(`/games/${id}/rate`, { method: "POST", body: { liked, comment } });
      setText("");
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
    }
  };

  if (!d) {
    return (
      <SafeAreaView style={{ flex: 1 }}>
        <Header title="" />
        {error ? <Text style={{ color: colors.red, padding: 24 }}>{error}</Text> : <ActivityIndicator color="#fff" style={{ marginTop: 40 }} />}
      </SafeAreaView>
    );
  }
  const g = d.game;
  const pill = { flexDirection: "row" as const, alignItems: "center" as const, backgroundColor: colors.card, borderRadius: 20, paddingHorizontal: 14, paddingVertical: 10, gap: 6 };

  return (
    <SafeAreaView style={{ flex: 1 }}>
      <Header title={g.title} />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        <Image source={{ uri: g.thumbnailUrl }} style={{ width: "100%", aspectRatio: 16 / 9, borderRadius: 16, backgroundColor: colors.card }} contentFit="cover" />
        <Text style={{ color: "#fff", fontSize: 24, fontWeight: "800", marginTop: 14 }}>{g.title}</Text>
        <Text style={{ color: colors.muted, marginTop: 4 }}>{g.creator} · {g.genre}</Text>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, marginVertical: 16 }}>
          <Pressable style={pill} onPress={() => rate(true)}>
            <Ionicons name={d.myVote === "up" ? "thumbs-up" : "thumbs-up-outline"} size={20} color={d.myVote === "up" ? colors.green : "#fff"} />
            <Text style={{ color: "#fff", fontWeight: "700" }}>{g.rating}%</Text>
          </Pressable>
          <Pressable style={pill} onPress={() => rate(false)}>
            <Ionicons name={d.myVote === "down" ? "thumbs-down" : "thumbs-down-outline"} size={20} color={d.myVote === "down" ? colors.red : "#fff"} />
          </Pressable>
          <View style={pill}>
            <Ionicons name="people-outline" size={20} color="#fff" />
            <Text style={{ color: "#fff", fontWeight: "700" }}>{g.playing.toLocaleString()} active</Text>
          </View>
        </ScrollView>

        <Pressable onPress={() => router.push(`/play/${g.id}`)} style={{ backgroundColor: colors.blue, borderRadius: 14, height: 56, alignItems: "center", justifyContent: "center", flexDirection: "row", gap: 8 }}>
          <Ionicons name="play" size={26} color="#fff" />
          <Text style={{ color: "#fff", fontSize: 18, fontWeight: "800" }}>Play</Text>
        </Pressable>

        {d.friendsPlaying.length ? (
          <Text style={{ color: colors.green, marginTop: 14 }}>{d.friendsPlaying.map((f) => f.username).join(", ")} playing now</Text>
        ) : null}

        <Text style={{ color: "#fff", fontSize: 20, fontWeight: "800", marginTop: 24 }}>Description</Text>
        <Text style={{ color: colors.muted, fontSize: 15, marginTop: 6, lineHeight: 22 }}>{g.description}</Text>

        <Text style={{ color: "#fff", fontSize: 20, fontWeight: "800", marginTop: 24 }}>Information</Text>
        <View style={{ flexDirection: "row", justifyContent: "space-between", marginTop: 8 }}>
          <Text style={{ color: colors.muted }}>Visits</Text>
          <Text style={{ color: "#fff", fontWeight: "700" }}>{g.visits.toLocaleString()}</Text>
        </View>

        <Text style={{ color: "#fff", fontSize: 20, fontWeight: "800", marginTop: 24, marginBottom: 8 }}>Comments</Text>
        <View style={{ flexDirection: "row", gap: 8, marginBottom: 12 }}>
          <TextInput value={text} onChangeText={setText} placeholder="Write a comment" placeholderTextColor={colors.muted}
            style={{ flex: 1, backgroundColor: colors.card, color: "#fff", borderRadius: 12, paddingHorizontal: 14, height: 46 }} />
          <Pressable onPress={() => text.trim() && rate(d.myVote !== "down", text)} style={{ backgroundColor: colors.green, borderRadius: 12, paddingHorizontal: 16, justifyContent: "center" }}>
            <Text style={{ color: "#fff", fontWeight: "700" }}>Post</Text>
          </Pressable>
        </View>
        {d.comments.map((c) => (
          <View key={c.id} style={{ flexDirection: "row", marginBottom: 12 }}>
            <Image source={c.user.avatarUrl ? { uri: c.user.avatarUrl } : undefined} style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: colors.card }} />
            <View style={{ marginLeft: 10, flex: 1 }}>
              <Text style={{ color: "#fff", fontWeight: "700" }}>{c.user.username}</Text>
              <Text style={{ color: colors.muted, marginTop: 2 }}>{c.body}</Text>
            </View>
          </View>
        ))}
        {error ? <Text style={{ color: colors.red }}>{error}</Text> : null}
      </ScrollView>
    </SafeAreaView>
  );
}
