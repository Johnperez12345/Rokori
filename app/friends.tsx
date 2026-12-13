import { Image } from "expo-image";
import { useRouter } from "expo-router";
import React, { useCallback, useEffect, useState } from "react";
import { ScrollView, Text, TextInput, View } from "react-native";
import { Pressable } from "../src/Tap";
import { SafeAreaView } from "react-native-safe-area-context";
import { api, Friend } from "../src/api";
import { cap, useBadges } from "../src/badges";
import { Header } from "../src/Header";
import { colors } from "../src/theme";

type Lists = { friends: Friend[]; incoming: Friend[]; outgoing: Friend[] };
type Found = Friend & { relation: "none" | "friends" | "incoming" | "outgoing" };

export default function Friends() {
  const router = useRouter();
  const [l, setL] = useState<Lists>({ friends: [], incoming: [], outgoing: [] });
  const [q, setQ] = useState("");
  const [found, setFound] = useState<Found[]>([]);
  const { refresh: refreshBadges } = useBadges();

  const load = useCallback(() => api<Lists>("/friends").then(setL).catch(() => {}), []);
  useEffect(() => {
    load();
    refreshBadges();
    const t = setInterval(() => {
      load();
      refreshBadges();
    }, 6000);
    return () => clearInterval(t);
  }, [load, refreshBadges]);
  useEffect(() => {
    if (!q.trim()) return setFound([]);
    const t = setTimeout(() => api<{ users: Found[] }>(`/users/search?q=${encodeURIComponent(q.trim())}`).then((r) => setFound(r.users)).catch(() => {}), 300);
    return () => clearTimeout(t);
  }, [q]);

  const act = async (path: string, userId: number) => {
    await api(path, { method: "POST", body: { userId } }).catch(() => {});
    await load();
    refreshBadges();
    if (q.trim()) api<{ users: Found[] }>(`/users/search?q=${encodeURIComponent(q.trim())}`).then((r) => setFound(r.users)).catch(() => {});
  };

  const Row = ({ u, action }: { u: Friend; action?: { label: string; onPress: () => void } }) => (
    <Pressable onPress={() => router.push(`/thread/${u.id}`)} style={{ flexDirection: "row", alignItems: "center", marginBottom: 12 }}>
      <View>
        <Image source={u.avatarUrl ? { uri: u.avatarUrl } : undefined} style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: colors.card }} />
        {u.isOnline ? <View style={{ position: "absolute", right: 0, bottom: 0, width: 14, height: 14, borderRadius: 7, backgroundColor: colors.green, borderWidth: 2, borderColor: colors.bg }} /> : null}
      </View>
      <View style={{ flex: 1, marginLeft: 12 }}>
        <Text style={{ color: "#fff", fontWeight: "700", fontSize: 16 }}>{u.username}</Text>
        <Text style={{ color: colors.muted, fontSize: 13 }} numberOfLines={1}>{u.currentGame?.title ?? (u.isOnline ? "Online" : "Offline")}</Text>
      </View>
      {action ? (
        <Pressable onPress={action.onPress} style={{ backgroundColor: colors.green, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 8 }}>
          <Text style={{ color: "#fff", fontWeight: "700" }}>{action.label}</Text>
        </Pressable>
      ) : null}
    </Pressable>
  );
  const Title = ({ t, badge }: { t: string; badge?: number }) => (
    <View style={{ flexDirection: "row", alignItems: "center", marginVertical: 10, gap: 8 }}>
      <Text style={{ color: "#fff", fontSize: 20, fontWeight: "800" }}>{t}</Text>
      {badge ? (
        <View style={{ backgroundColor: colors.blue, borderRadius: 10, minWidth: 20, height: 20, alignItems: "center", justifyContent: "center", paddingHorizontal: 5 }}>
          <Text style={{ color: "#fff", fontSize: 11, fontWeight: "800" }}>{cap(badge)}</Text>
        </View>
      ) : null}
    </View>
  );

  return (
    <SafeAreaView style={{ flex: 1 }}>
      <Header title="Friends" />
      <ScrollView contentContainerStyle={{ padding: 16 }} keyboardShouldPersistTaps="handled">
        <TextInput value={q} onChangeText={setQ} autoCapitalize="none" placeholder="Search by username" placeholderTextColor={colors.muted}
          style={{ backgroundColor: colors.card, color: "#fff", borderRadius: 12, paddingHorizontal: 14, height: 48, fontSize: 16 }} />
        {found.length ? <Title t="Search results" /> : null}
        {found.map((u) => (
          <Row key={u.id} u={u}
            action={u.relation === "none" ? { label: "Add", onPress: () => act("/friends/request", u.id) }
              : u.relation === "incoming" ? { label: "Accept", onPress: () => act("/friends/accept", u.id) }
              : { label: u.relation === "friends" ? "Friends" : "Sent", onPress: () => {} }} />
        ))}
        {l.incoming.length ? <Title t={`Requests (${l.incoming.length})`} badge={l.incoming.length} /> : null}
        {l.incoming.map((u) => <Row key={u.id} u={u} action={{ label: "Accept", onPress: () => act("/friends/accept", u.id) }} />)}
        <Title t={`Friends (${l.friends.length})`} />
        {l.friends.map((u) => <Row key={u.id} u={u} />)}
        {l.outgoing.length ? <Title t="Sent requests" /> : null}
        {l.outgoing.map((u) => <Row key={u.id} u={u} />)}
      </ScrollView>
    </SafeAreaView>
  );
}
