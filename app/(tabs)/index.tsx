import { Image } from "expo-image";
import { useFocusEffect, useRouter } from "expo-router";
import React, { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, FlatList, RefreshControl, ScrollView, Text, View } from "react-native";
import { Pressable } from "../../src/Tap";
import { SafeAreaView } from "react-native-safe-area-context";
import { api, Game, HomeData } from "../../src/api";
import { useBadges } from "../../src/badges";
import { FriendsRow, GameCard, TabRow, TopBar } from "../../src/components/Home";
import { Drawer } from "../../src/components/Drawer";
import { colors } from "../../src/theme";

type Charts = { trending: Game[]; topRated: Game[]; mostPlayed: Game[] };

export default function Home() {
  const router = useRouter();
  const [data, setData] = useState<HomeData | null>(null);
  const [charts, setCharts] = useState<Charts | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [tab, setTab] = useState("For you");
  const [menu, setMenu] = useState(false);
  const [plusNote, setPlusNote] = useState(false);
  const { badges, refresh: refreshBadges } = useBadges();

  const load = useCallback(async () => {
    try {
      setError(null);
      setData(await api<HomeData>("/home"));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
    }
  }, []);

  // Reload on focus, then every 10s so a friend who just started playing shows up with a Join button.
  useFocusEffect(
    useCallback(() => {
      load();
      refreshBadges();
      const t = setInterval(load, 10000);
      return () => clearInterval(t);
    }, [load, refreshBadges]),
  );

  useEffect(() => {
    if (tab === "Charts" && !charts) api<Charts>("/charts").then(setCharts).catch(() => {});
  }, [tab, charts]);

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  if (!data) {
    return (
      <SafeAreaView style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
        {error ? <Text style={{ color: colors.red, padding: 24, textAlign: "center" }}>{error}</Text> : <ActivityIndicator color="#fff" />}
      </SafeAreaView>
    );
  }

  const list: (Game | null)[] = data.games.length % 2 ? [...data.games, null] : data.games;
  const lists: [string, Game[] | undefined][] = [
    ["Top Trending", charts?.trending],
    ["Up-and-Coming", charts?.trending],
    ["Top Playing Now", charts?.mostPlayed],
    ["Top Rated", charts?.topRated],
    ["Most Popular", charts?.mostPlayed],
  ];

  return (
    <SafeAreaView style={{ flex: 1 }} edges={["top"]}>
      <TopBar
        unread={data.unreadNotifications}
        menuDot={badges.unreadMessages + badges.friendRequests > 0}
        onMenu={() => setMenu(true)}
        onSearch={() => router.push("/search")}
        onBell={() => router.push("/notifications")}
        onCoins={() => router.push("/rokur")}
      />
      <TabRow active={tab} onChange={setTab} />
      {tab === "Charts" ? (
        <ScrollView contentContainerStyle={{ padding: 16 }}>
          {!charts ? <ActivityIndicator color="#fff" style={{ marginTop: 24 }} /> : null}
          {lists.map(([title, games]) =>
            games ? (
              <View key={title} style={{ marginBottom: 20 }}>
                <Text style={{ color: "#fff", fontSize: 22, fontWeight: "800", marginBottom: 6 }}>{title}</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
                  {games.map((g) => (
                    <Pressable key={g.id} onPress={() => router.push(`/game/${g.id}`)} style={{ width: 108 }}>
                      <Image source={{ uri: g.thumbnailUrl }} style={{ width: 108, height: 108, borderRadius: 10 }} contentFit="cover" />
                      <Text numberOfLines={2} style={{ color: "#fff", fontWeight: "700", marginTop: 6 }}>{g.title}</Text>
                      <Text style={{ color: colors.muted, fontSize: 12 }}>{g.rating}% · {g.playing} playing</Text>
                    </Pressable>
                  ))}
                </ScrollView>
              </View>
            ) : null,
          )}
        </ScrollView>
      ) : tab === "Plus" ? (
        <ScrollView contentContainerStyle={{ padding: 16, gap: 10 }}>
          <Text style={{ color: "#fff", fontSize: 22, fontWeight: "800" }}>Rokori Plus</Text>
          {["Discounts on avatar items", "Free private servers", "Send Rokur to friends", "Customize your profile and app theme"].map((t) => (
            <Text key={t} style={{ color: "#ddd" }}>• {t}</Text>
          ))}
          <Pressable onPress={() => setPlusNote(true)} style={{ backgroundColor: colors.blue, borderRadius: 10, padding: 14, alignItems: "center" }}>
            <Text style={{ color: "#fff", fontWeight: "800" }}>Subscribe to Plus</Text>
          </Pressable>
          {plusNote ? <Text style={{ color: colors.muted }}>Plus is coming soon. You were not charged.</Text> : null}
          {data.featured ? (
            <View style={{ marginTop: 12 }}>
              <Text style={{ color: "#fff", fontSize: 20, fontWeight: "800", marginBottom: 10 }}>Popular right now</Text>
              <GameCard game={data.featured} featured />
            </View>
          ) : null}
        </ScrollView>
      ) : (
        <FlatList
          data={list}
          numColumns={2}
          keyExtractor={(g, i) => (g ? String(g.id) : `pad-${i}`)}
          contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 24 }}
          columnWrapperStyle={{ gap: 12, marginBottom: 18 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#fff" />}
          ListHeaderComponent={
            <View>
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                <FriendsRow friends={data.friends} />
              </ScrollView>
              <Text style={{ color: "#fff", fontSize: 28, fontWeight: "800", marginBottom: 14 }}>Recommended For You</Text>
              {data.featured ? (
                <View style={{ marginBottom: 20 }}>
                  <GameCard game={data.featured} featured />
                </View>
              ) : null}
            </View>
          }
          renderItem={({ item }) => (item ? <GameCard game={item} /> : <View style={{ flex: 1 }} />)}
        />
      )}
      <Drawer visible={menu} onClose={() => setMenu(false)} />
    </SafeAreaView>
  );
}
