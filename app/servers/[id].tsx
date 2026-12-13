import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, ScrollView, Text, View } from "react-native";
import { Pressable } from "../../src/Tap";
import { SafeAreaView } from "react-native-safe-area-context";
import { api } from "../../src/api";
import { colors } from "../../src/theme";
import { Select } from "../../src/ui";

type Player = { id: number; username: string; avatarUrl: string | null; isFriend: boolean };
type Server = { id: string; count: number; max: number; players: Player[] };
type Data = {
  game: { id: number; title: string; thumbnailUrl: string };
  serverSize: number;
  myServerId: string | null;
  friendsServers: Server[];
  servers: Server[];
};

const SORTS = [
  { label: "Recommended For You", value: "recommended" },
  { label: "Most players", value: "most" },
  { label: "Fewest players", value: "fewest" },
];

export default function Servers() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const [d, setD] = useState<Data | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sort, setSort] = useState("recommended");
  const [hideFull, setHideFull] = useState(true);
  const [loading, setLoading] = useState(false);
  const [plusNote, setPlusNote] = useState(false);

  const load = useCallback(
    async (quiet = false) => {
      if (!quiet) setLoading(true);
      try {
        setD(await api<Data>(`/games/${id}/servers`));
        setError(null);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Something went wrong.");
      }
      setLoading(false);
    },
    [id],
  );
  useEffect(() => {
    load();
    const t = setInterval(() => load(true), 5000); // servers fill up and empty out, keep the list live
    return () => clearInterval(t);
  }, [load]);

  const join = (s: Server) => router.push(`/play/${id}?server=${s.id}` as never);

  const shown = (d?.servers ?? [])
    .filter((s) => !hideFull || s.count < s.max)
    .sort((a, b) => (sort === "fewest" ? a.count - b.count : b.count - a.count));

  const refresh = () => (
    <Pressable onPress={() => load()} hitSlop={10} style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
      <Text style={{ color: colors.muted, fontSize: 16 }}>Refresh</Text>
      {loading ? <ActivityIndicator size="small" color={colors.muted} /> : <Ionicons name="refresh" size={20} color={colors.muted} />}
    </Pressable>
  );
  const section = (title: string) => (
    <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 26, marginBottom: 12, paddingHorizontal: 4 }}>
      <Text style={{ color: "#fff", fontSize: 17, fontWeight: "700" }}>{title}</Text>
      {refresh()}
    </View>
  );
  const empty = () => <Text style={{ color: colors.muted, textAlign: "center", paddingVertical: 18, fontSize: 16 }}>No Servers Found.</Text>;
  const grid = (list: Server[]) => (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>
      {list.map((s) => (
        <View key={s.id} style={{ width: "48%" }}>
          <ServerCard s={s} mine={s.id === d?.myServerId} onJoin={() => join(s)} />
        </View>
      ))}
    </View>
  );

  return (
    <SafeAreaView style={{ flex: 1 }}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", height: 52, backgroundColor: "#1b1c1f" }}>
        <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))} hitSlop={12} style={{ position: "absolute", left: 14 }}>
          <Ionicons name="close" size={28} color="#fff" />
        </Pressable>
        <Text style={{ color: "#fff", fontSize: 18, fontWeight: "700" }}>Servers</Text>
      </View>
      {!d ? (
        error ? <Text style={{ color: colors.red, padding: 24 }}>{error}</Text> : <ActivityIndicator color="#fff" style={{ marginTop: 40 }} />
      ) : (
        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
          <Text style={{ color: "#fff", fontSize: 22, fontWeight: "800" }}>Private servers</Text>
          <Text style={{ color: colors.muted, marginTop: 4, marginBottom: 14 }}>Play in your own space, solo or with people you invite</Text>
          <View style={{ flexDirection: "row", gap: 12, alignItems: "center", marginBottom: 12 }}>
            <Image source={{ uri: d.game.thumbnailUrl }} style={{ width: 72, height: 72, borderRadius: 10, backgroundColor: colors.card }} contentFit="cover" />
            <View style={{ flex: 1 }}>
              <Text style={{ color: "#fff", fontWeight: "700", fontSize: 15 }}>{d.game.title} private server</Text>
              <Text style={{ color: colors.muted, marginTop: 2 }}>Requires subscription</Text>
            </View>
          </View>
          <Pressable onPress={() => setPlusNote(true)} style={{ backgroundColor: colors.blue, borderRadius: 8, height: 42, alignItems: "center", justifyContent: "center" }}>
            <Text style={{ color: "#fff", fontWeight: "700" }}>Free with Plus</Text>
          </Pressable>
          <Pressable onPress={() => setPlusNote(true)} style={{ backgroundColor: colors.card, borderRadius: 8, height: 42, marginTop: 10, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6 }}>
            <MaterialCommunityIcons name="hexagon-outline" size={20} color="#fff" />
            <Text style={{ color: "#fff", fontWeight: "700" }}>10/month</Text>
          </Pressable>
          {plusNote ? <Text style={{ color: colors.muted, marginTop: 8 }}>Private servers are coming soon with Rokori Plus. You were not charged.</Text> : null}

          {section("Servers My Friends Are In")}
          {d.friendsServers.length ? grid(d.friendsServers) : empty()}

          {section("Other Servers")}
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 4 }}>
            <Text style={{ color: "#fff" }}>Sort By</Text>
            <View style={{ width: 220 }}>
              <Select label="Sort" value={sort} options={SORTS} onChange={setSort} flex={0} />
            </View>
          </View>
          <Pressable onPress={() => setHideFull((v) => !v)} style={{ flexDirection: "row", alignItems: "center", gap: 10, marginVertical: 14, paddingHorizontal: 4 }}>
            <Ionicons name={hideFull ? "checkbox" : "square-outline"} size={26} color={hideFull ? "#fff" : colors.muted} />
            <Text style={{ color: "#fff" }}>Exclude Full Servers</Text>
          </Pressable>
          {shown.length ? grid(shown) : empty()}
          <Text style={{ color: colors.muted, textAlign: "center", marginTop: 20, fontSize: 12 }}>Server size: {d.serverSize} players max</Text>
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

function ServerCard({ s, mine, onJoin }: { s: Server; mine: boolean; onJoin: () => void }) {
  const full = s.count >= s.max;
  // up to 4 circles; when there are more people the last circle becomes "+N"
  const faces = s.count > 4 ? s.players.slice(0, 3) : s.players.slice(0, 4);
  const more = s.count - faces.length;
  const circle = { width: 52, height: 52, borderRadius: 26, backgroundColor: "#393b3d", alignItems: "center" as const, justifyContent: "center" as const };
  return (
    <View style={{ backgroundColor: colors.card, borderRadius: 12, padding: 12, alignItems: "center", gap: 6 }}>
      {faces.map((p) => (
        <View key={p.id} style={[circle, p.isFriend && { borderWidth: 2, borderColor: colors.green }]}>
          <Image source={p.avatarUrl ? { uri: p.avatarUrl } : undefined} style={{ width: "100%", height: "100%", borderRadius: 26 }} contentFit="cover" />
        </View>
      ))}
      {more > 0 ? (
        <View style={circle}>
          <Text style={{ color: "#fff", fontWeight: "700" }}>+{more}</Text>
        </View>
      ) : null}
      <Text style={{ color: colors.muted, fontSize: 12, marginTop: 4 }}>{s.count} of {s.max} people max</Text>
      <View style={{ width: "100%", height: 4, borderRadius: 2, backgroundColor: "#393b3d", overflow: "hidden" }}>
        <View style={{ width: `${Math.min(100, (s.count / s.max) * 100)}%`, height: "100%", backgroundColor: full ? colors.red : "#fff" }} />
      </View>
      <Pressable onPress={onJoin} disabled={full && !mine} style={{ width: "100%", height: 36, borderRadius: 8, backgroundColor: "#393b3d", alignItems: "center", justifyContent: "center", marginTop: 4, opacity: full && !mine ? 0.5 : 1 }}>
        <Text style={{ color: "#fff", fontWeight: "700" }}>{mine ? "Rejoin" : full ? "Full" : "Join"}</Text>
      </Pressable>
      <Text style={{ color: colors.muted, fontSize: 10, alignSelf: "flex-start" }}>ID: {s.id}</Text>
    </View>
  );
}
