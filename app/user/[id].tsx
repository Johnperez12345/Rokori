import { Image } from "expo-image";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useEffect, useState } from "react";
import { ActivityIndicator, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { api, Friend } from "../../src/api";
import { AvatarColors, DEFAULT_COLORS } from "../../src/avatar";
import { Game3D } from "../../src/Game3D";
import { Header } from "../../src/Header";
import { colors } from "../../src/theme";
import { Button } from "../../src/ui";

import { Verified } from "../../src/Verified";

type Profile = { user: Friend; avatar: AvatarColors | null; friends: number; prices: Record<string, number> };
const NAMES: Record<string, string> = { hair: "Brown Hair", head: "Neck Ring", build: "Tall", top: "Black Jacket", bottom: "Denim Shorts", outerwear: "Red Coat", shoes: "White Sneakers", shirtc: "Teal Shirt", pantsc: "Olive Pants", tshirt: "Gold Logo", hat: "Red Cap", face: "Shades", neck: "Scarf", back: "Backpack", waist: "Gold Belt", shoulder: "Purple Buddy", front: "Badge", gear: "Sword", background: "Purple Night", anim: "Float", emote: "Wave", makeup: "Blush" };

export default function UserProfile() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const [d, setD] = useState<Profile | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    api<Profile>(`/profile/${id}`).then(setD, (e) => setError(e.message));
  }, [id]);
  if (!d) return <SafeAreaView style={{ flex: 1 }}><Header title="" />{error ? <Text style={{ color: colors.red, padding: 24 }}>{error}</Text> : <ActivityIndicator color="#fff" />}</SafeAreaView>;
  const u = d.user;
  const wearing = (d.avatar?.items ?? "").split(",").filter(Boolean);
  return (
    <SafeAreaView style={{ flex: 1 }}>
      <Header title="" />
      <ScrollView contentContainerStyle={{ paddingBottom: 30 }}>
        <View style={{ height: 300 }}><Game3D mode="preview" colors={d.avatar ?? DEFAULT_COLORS} name={u.username} /></View>
        <View style={{ padding: 16, gap: 10 }}>
          <View style={{ flexDirection: "row", gap: 12, alignItems: "center" }}>
            <Image source={{ uri: u.avatarUrl ?? undefined }} style={{ width: 72, height: 72, borderRadius: 36, backgroundColor: colors.card }} />
            <View>
              <Text style={{ color: "#fff", fontSize: 20, fontWeight: "800" }}>{u.username} <Verified on={(u as { verified?: boolean }).verified} size={19} /></Text>
              <Text style={{ color: colors.muted }}>@{u.username.toLowerCase()} · {d.friends} Friends</Text>
            </View>
          </View>
          {u.currentGame ? <Button title="Join" onPress={() => router.push((u.currentGame!.serverId ? `/play/${u.currentGame!.id}?server=${u.currentGame!.serverId}` : `/play/${u.currentGame!.id}?friend=${u.id}`) as never)} /> : null}
          <Button title="Chat" variant="secondary" onPress={() => router.push(`/thread/${u.id}`)} />
          <Text style={{ color: "#fff", fontSize: 19, fontWeight: "800" }}>Currently Wearing</Text>
          {wearing.length ? wearing.map((i) => (
            <View key={i} style={{ flexDirection: "row", justifyContent: "space-between", backgroundColor: colors.card, borderRadius: 10, padding: 14 }}>
              <Text style={{ color: "#fff", fontWeight: "700" }}>{NAMES[i] ?? i}</Text>
              <Text style={{ color: colors.muted }}>{d.prices[i] ? `${d.prices[i]} Rokur` : "Free"}</Text>
            </View>
          )) : <Text style={{ color: colors.muted }}>No items yet.</Text>}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
