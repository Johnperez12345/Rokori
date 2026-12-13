import { useFocusEffect, useRouter } from "expo-router";
import React, { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, FlatList, RefreshControl, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { api, Game, HomeData } from "../../src/api";
import { ChartRow, FriendsRow, GameCard, TabRow, TopBar } from "../../src/components/Home";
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

  const load = useCallback(async () => {
    try {
      setError(null);
      setData(await api<HomeData>("/home"));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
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
    ["Top Rated", charts?.topRated],
    ["Most Played", charts?.mostPlayed],
  ];

  return (
    <SafeAreaView style={{ flex: 1 }} edges={["top"]}>
      <TopBar
        unread={data.unreadNotifications}
        onMenu={() => setMenu(true)}
        onSearch={() => router.push("/search")}
        onBell={() => router.push("/notifications")}
        onCoins={() => router.push("/soon?title=Rokur")}
      />
      <TabRow active={tab} onChange={setTab} />
      {tab === "Charts" ? (
        <ScrollView contentContainerStyle={{ padding: 16 }}>
          {!charts ? <ActivityIndicator color="#fff" style={{ marginTop: 24 }} /> : null}
          {lists.map(([title, games]) =>
            games ? (
              <View key={title} style={{ marginBottom: 20 }}>
                <Text style={{ color: "#fff", fontSize: 22, fontWeight: "800", marginBottom: 6 }}>{title}</Text>
                {games.map((g, i) => (
                  <ChartRow key={g.id} game={g} rank={i + 1} />
                ))}
              </View>
            ) : null,
          )}
        </ScrollView>
      ) : tab === "Plus" ? (
        <View style={{ padding: 24 }}>
          <Text style={{ color: colors.muted, fontSize: 16 }}>Rokori Plus is coming soon.</Text>
        </View>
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
