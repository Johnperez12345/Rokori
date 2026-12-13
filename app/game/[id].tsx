import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Image } from "expo-image";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, ScrollView, Share, Text, TextInput, View } from "react-native";
import { Pressable } from "../../src/Tap";
import { SafeAreaView } from "react-native-safe-area-context";
import { api, Friend } from "../../src/api";
import { Header } from "../../src/Header";
import { colors } from "../../src/theme";

type GameFull = { id: number; title: string; creator: string; genre: string; description: string; thumbnailUrl: string; rating: number; likes: number; dislikes: number; playing: number; visits: number; serverSize: number };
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
  const [toast, setToast] = useState(false);
  const [more, setMore] = useState(false);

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
    if (!(await AsyncStorage.getItem(`played_${id}`))) {
      setToast(true);
      setTimeout(() => setToast(false), 3000);
      return;
    }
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
  const white = { color: "#fff", fontWeight: "700" as const };
  const pill = { flexDirection: "row" as const, alignItems: "center" as const, backgroundColor: colors.card, borderRadius: 10, paddingHorizontal: 12, height: 38, gap: 6 };
  const head = { ...white, fontSize: 19, marginTop: 22, marginBottom: 6 };
  const play = async () => {
    await AsyncStorage.setItem(`played_${id}`, "1");
    router.push(`/play/${g.id}`);
  };
  const info: [string, string, (() => void)?][] = [
    ["Visits", g.visits.toLocaleString()],
    ["Content Maturity", "Minimal"],
    ["Developer", g.creator],
    ["Server Size", String(g.serverSize)],
    ["Genre", g.genre],
    ["Voice Chat", "Not supported"],
    ["Camera", "Supported"],
    ["Servers", "View  ›", () => router.push(`/servers/${g.id}`)],
  ];

  return (
    <SafeAreaView style={{ flex: 1 }}>
      <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))} style={{ padding: 14 }}>
        <Ionicons name="close" size={28} color="#fff" />
      </Pressable>
      <ScrollView contentContainerStyle={{ padding: 16, paddingTop: 0 }} keyboardShouldPersistTaps="handled">
        <View style={{ flexDirection: "row", gap: 12, marginBottom: 14 }}>
          <Image source={{ uri: g.thumbnailUrl }} style={{ width: 62, height: 62, borderRadius: 10 }} contentFit="cover" />
          <View style={{ flex: 1 }}>
            <Text style={{ ...white, fontSize: 19 }}>{g.title}</Text>
            <Text style={{ color: colors.muted }}>{g.creator}</Text>
            <Text style={{ color: colors.muted }}>Maturity: Minimal</Text>
          </View>
        </View>
        <Image source={{ uri: g.thumbnailUrl }} style={{ width: "100%", aspectRatio: 16 / 9, borderRadius: 12, backgroundColor: colors.card }} contentFit="cover" />
        <View style={{ flexDirection: "row", gap: 8, marginTop: 14 }}>
          <View style={[pill, { gap: 14 }]}>
            <Pressable onPress={() => rate(true)} style={{ flexDirection: "row", gap: 6, alignItems: "center" }}>
              <Ionicons name={d.myVote === "up" ? "thumbs-up" : "thumbs-up-outline"} size={19} color="#fff" />
              <Text style={white}>{g.rating}%</Text>
            </Pressable>
            <Pressable onPress={() => rate(false)} hitSlop={10}>
              <Ionicons name={d.myVote === "down" ? "thumbs-down" : "thumbs-down-outline"} size={19} color="#fff" />
            </Pressable>
          </View>
          <View style={pill}>
            <Ionicons name="people-outline" size={19} color="#fff" />
            <Text style={white}>{g.playing.toLocaleString()} active</Text>
          </View>
        </View>

        <Text style={head}>Description</Text>
        <Text numberOfLines={more ? undefined : 3} style={{ color: "#ddd", lineHeight: 21 }}>{g.description}</Text>
        <Text onPress={() => setMore(!more)} style={{ ...white, textDecorationLine: "underline", marginTop: 4 }}>{more ? "less" : "more"}</Text>

        <Text style={head}>Information</Text>
        {info.map(([k, v, onPress]) => (
          <Pressable key={k} disabled={!onPress} onPress={onPress} style={{ flexDirection: "row", justifyContent: "space-between", paddingVertical: 13, borderBottomWidth: 1, borderBottomColor: colors.card }}>
            <Text style={{ color: colors.muted }}>{k}</Text>
            <Text style={white}>{v}</Text>
          </Pressable>
        ))}

        <Text style={head}>Comments</Text>
        <View style={{ flexDirection: "row", gap: 8, marginBottom: 12 }}>
          <TextInput value={text} onChangeText={setText} placeholder="Write a comment" placeholderTextColor={colors.muted}
            style={{ flex: 1, backgroundColor: colors.card, color: "#fff", borderRadius: 10, paddingHorizontal: 14, height: 44 }} />
          <Pressable onPress={() => text.trim() && rate(d.myVote !== "down", text)} style={[pill, { height: 44 }]}>
            <Text style={white}>Post</Text>
          </Pressable>
        </View>
        {d.comments.map((c) => (
          <Text key={c.id} style={{ color: colors.muted, marginBottom: 10 }}><Text style={white}>{c.user.username}  </Text>{c.body}</Text>
        ))}
        {error ? <Text style={{ color: colors.red }}>{error}</Text> : null}
      </ScrollView>
      {toast ? (
        <View style={{ backgroundColor: "#fff", padding: 14, flexDirection: "row", gap: 10 }}>
          <Ionicons name="warning-outline" size={20} color="#111" />
          <Text style={{ color: "#111", flex: 1 }}>You must play this game before rating it.</Text>
        </View>
      ) : null}
      <View style={{ flexDirection: "row", gap: 8, padding: 12, alignItems: "center" }}>
        <Pressable onPress={() => Share.share({ message: g.title })} style={{ padding: 8 }}>
          <Ionicons name="ellipsis-horizontal-circle-outline" size={28} color="#fff" />
        </Pressable>
        <Pressable onPress={() => router.push("/friends")} style={{ padding: 8 }}>
          <Ionicons name="person-add-outline" size={26} color="#fff" />
        </Pressable>
        <Pressable onPress={play} style={{ flex: 1, backgroundColor: colors.blue, borderRadius: 10, height: 50, alignItems: "center", justifyContent: "center" }}>
          <Ionicons name="play" size={30} color="#fff" />
        </Pressable>
      </View>
    </SafeAreaView>
  );
}
