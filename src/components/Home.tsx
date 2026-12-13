import { useState } from "react";
import { Verified } from "../Verified";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import React from "react";
import { Modal, StyleSheet, Text, View } from "react-native";
import { Pressable } from "../Tap";
import { Friend, Game } from "../api";
import { cap, useBadges } from "../badges";
import { APP_NAME, colors } from "../theme";

export function TopBar(p: { unread: number; menuDot?: boolean; onMenu: () => void; onSearch: () => void; onBell: () => void; onCoins: () => void }) {
  return (
    <View style={s.top}>
      <View style={s.row}>
        <Pressable onPress={p.onMenu} hitSlop={10}>
          <Ionicons name="menu" size={34} color="#fff" />
          {p.menuDot ? <View style={s.menuDot} /> : null}
        </Pressable>
        <Text style={s.logo}>{APP_NAME.toUpperCase()}</Text>
      </View>
      <View style={[s.row, { gap: 22 }]}>
        <Pressable onPress={p.onSearch} hitSlop={10}>
          <Ionicons name="search" size={28} color="#fff" />
        </Pressable>
        <Pressable onPress={p.onCoins} hitSlop={10}>
          <MaterialCommunityIcons name="hexagon-outline" size={30} color="#fff" />
        </Pressable>
        <Pressable onPress={p.onBell} hitSlop={10}>
          <Ionicons name="notifications-outline" size={28} color="#fff" />
          {p.unread > 0 ? (
            <View style={s.badge}>
              <Text style={s.badgeText}>{p.unread > 99 ? "99+" : p.unread}</Text>
            </View>
          ) : null}
        </Pressable>
      </View>
    </View>
  );
}

export function TabRow({ active, onChange }: { active: string; onChange: (t: string) => void }) {
  return (
    <View style={s.tabs}>
      {["For you", "Charts", "Plus"].map((t) => (
        <Pressable key={t} onPress={() => onChange(t)} style={[s.tab, active === t && s.tabActive]}>
          <Text style={{ color: active === t ? "#fff" : colors.muted, fontSize: 18 }}>{t}</Text>
        </Pressable>
      ))}
      <View style={s.chip}>
        <Text style={{ color: "#fff", fontSize: 16 }}>New</Text>
      </View>
    </View>
  );
}

export function FriendsRow({ friends }: { friends: Friend[] }) {
  const router = useRouter();
  const [sel, setSel] = useState<Friend | null>(null);
  const { badges } = useBadges();
  // Join the exact server the friend is in (or find them by id if it is an older entry)
  const joinPath = (f: Friend) => (f.currentGame?.serverId ? `/play/${f.currentGame.id}?server=${f.currentGame.serverId}` : `/play/${f.currentGame!.id}?friend=${f.id}`);
  return (
    <View style={s.friends}>
      <Pressable style={s.friend} onPress={() => router.push("/friends")}>
        <View style={[s.avatar, { backgroundColor: colors.card, alignItems: "center", justifyContent: "center" }]}>
          <Ionicons name="person-add-outline" size={30} color="#fff" />
          {badges.friendRequests > 0 ? (
            <View style={s.smallBadge}>
              <Text style={s.smallBadgeText}>{cap(badges.friendRequests)}</Text>
            </View>
          ) : null}
        </View>
        <Text style={s.friendName}>Add friends</Text>
      </Pressable>
      {friends.map((f) => (
        <Pressable key={f.id} style={s.friend} onPress={() => setSel(f)}>
          <View>
            <Image source={f.avatarUrl ? { uri: f.avatarUrl } : undefined} style={s.avatar} contentFit="cover" />
            {f.isOnline ? <View style={s.online} /> : null}
          </View>
          <Text style={s.friendName} numberOfLines={1}>{f.username} <Verified on={(f as { verified?: boolean }).verified} size={12} /></Text>
          <Text style={s.friendGame} numberOfLines={1}>{f.currentGame?.title ?? " "}</Text>
        </Pressable>
      ))}
      <Modal visible={!!sel} transparent animationType="slide" onRequestClose={() => setSel(null)}>
        <Pressable noAnim style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.6)" }} onPress={() => setSel(null)} />
        <View style={{ backgroundColor: "#1b1c1f", padding: 16, gap: 10, borderTopLeftRadius: 16, borderTopRightRadius: 16 }}>
          <Text style={[s.friendName, { textAlign: "center", fontSize: 17 }]}>{sel?.currentGame?.title ?? sel?.username}</Text>
          {([
            sel?.currentGame ? ["Join", joinPath(sel), "#335FFF"] : null,
            ["Chat with " + sel?.username, `/thread/${sel?.id}`, "#393b3d"],
            ["View profile", `/user/${sel?.id}`, "transparent"],
          ].filter(Boolean) as string[][]).map(([label, path, bg]) => (
            <Pressable key={label} onPress={() => { setSel(null); router.push(path as never); }} style={{ backgroundColor: bg, borderRadius: 10, padding: 13, alignItems: "center" }}>
              <Text style={{ color: "#fff", fontWeight: "700" }}>{label}</Text>
            </Pressable>
          ))}
        </View>
      </Modal>
    </View>
  );
}

export function GameCard({ game, featured }: { game: Game; featured?: boolean }) {
  const router = useRouter();
  return (
    <Pressable style={{ flex: 1 }} onPress={() => router.push(`/game/${game.id}`)}>
      <Image
        source={{ uri: game.thumbnailUrl }}
        style={{ width: "100%", aspectRatio: featured ? 16 / 9 : 1.78, borderRadius: 16, backgroundColor: colors.card }}
        contentFit="cover"
      />
      <Text style={[s.gameTitle, featured && { fontSize: 22 }]} numberOfLines={featured ? 2 : 1}>{game.title}</Text>
      <View style={s.row}>
        <Ionicons name="thumbs-up" size={18} color={colors.muted} />
        <Text style={{ color: colors.muted, fontSize: 16, marginLeft: 6 }}>{game.rating}% Rating</Text>
      </View>
    </Pressable>
  );
}

export function ChartRow({ game, rank }: { game: Game; rank: number }) {
  const router = useRouter();
  return (
    <Pressable style={[s.row, { paddingVertical: 8 }]} onPress={() => router.push(`/game/${game.id}`)}>
      <Text style={{ color: colors.muted, fontSize: 18, fontWeight: "800", width: 32 }}>{rank}</Text>
      <Image source={{ uri: game.thumbnailUrl }} style={{ width: 96, height: 54, borderRadius: 10, backgroundColor: colors.card }} contentFit="cover" />
      <View style={{ flex: 1, marginLeft: 12 }}>
        <Text style={{ color: "#fff", fontSize: 16, fontWeight: "700" }} numberOfLines={1}>{game.title}</Text>
        <Text style={{ color: colors.muted, fontSize: 13, marginTop: 2 }}>{game.rating}% Rating · {game.playing.toLocaleString()} playing</Text>
      </View>
    </Pressable>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center" },
  top: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, paddingVertical: 12 },
  logo: { color: "#fff", fontSize: 26, fontWeight: "900", letterSpacing: 1, marginLeft: 12 },
  menuDot: { position: "absolute", top: 2, right: 0, width: 10, height: 10, borderRadius: 5, backgroundColor: colors.blue },
  badge: { position: "absolute", top: -8, right: -10, minWidth: 22, height: 22, borderRadius: 11, backgroundColor: colors.blue, alignItems: "center", justifyContent: "center", paddingHorizontal: 4 },
  badgeText: { color: "#fff", fontSize: 12, fontWeight: "700" },
  smallBadge: { position: "absolute", top: -2, right: -2, minWidth: 20, height: 20, borderRadius: 10, backgroundColor: colors.blue, alignItems: "center", justifyContent: "center", paddingHorizontal: 5, borderWidth: 2, borderColor: colors.bg },
  smallBadgeText: { color: "#fff", fontSize: 11, fontWeight: "800" },
  tabs: { flexDirection: "row", alignItems: "center", paddingHorizontal: 16, borderBottomWidth: 1, borderBottomColor: colors.card },
  tab: { paddingVertical: 14, paddingHorizontal: 18, borderBottomWidth: 2, borderBottomColor: "transparent" },
  tabActive: { borderBottomColor: "#fff" },
  chip: { backgroundColor: colors.card, borderRadius: 20, paddingHorizontal: 16, paddingVertical: 8, marginLeft: 4 },
  friends: { flexDirection: "row", gap: 16, paddingVertical: 20 },
  friend: { width: 76, alignItems: "center" },
  avatar: { width: 72, height: 72, borderRadius: 36, backgroundColor: colors.card },
  online: { position: "absolute", right: 0, bottom: 0, width: 18, height: 18, borderRadius: 9, backgroundColor: colors.green, borderWidth: 3, borderColor: colors.bg },
  friendName: { color: "#fff", fontSize: 13, fontWeight: "700", marginTop: 8 },
  friendGame: { color: colors.muted, fontSize: 12 },
  gameTitle: { color: "#fff", fontSize: 17, fontWeight: "700", marginTop: 10, marginBottom: 4 },
});
