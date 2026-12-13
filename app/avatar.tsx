import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import React, { useEffect, useRef, useState } from "react";
import { ScrollView, Text, View } from "react-native";
import { Pressable } from "../src/Tap";
import { SafeAreaView } from "react-native-safe-area-context";
import { api } from "../src/api";
import { AvatarColors, DEFAULT_COLORS, loadColors, saveColors, SKINS } from "../src/avatar";
import { useAuth } from "../src/auth";
import { Game3D } from "../src/Game3D";
import { Game3DHandle } from "../src/avatar";
import { colors } from "../src/theme";
import { Button } from "../src/ui";

const CATS: Record<string, string[][]> = {
  Body: [["hair", "Hair", "Brown Hair", "face-woman"], ["head", "Head", "Neck Ring", "emoticon-outline"], ["build", "Build", "Tall", "human-male-height"]],
  Clothing: [["top", "Top", "Black Jacket", "tshirt-crew"], ["bottom", "Bottom", "Denim Shorts", "hanger"], ["outerwear", "Outerwear", "Red Coat", "coat-rack"], ["shoes", "Shoes", "White Sneakers", "shoe-sneaker"], ["shirtc", "Shirt Classic", "Teal Shirt", "tshirt-v"], ["pantsc", "Pants Classic", "Olive Pants", "hanger"], ["tshirt", "T-Shirt", "Gold Logo", "tshirt-crew-outline"]],
  Accessories: [["hat", "Hat", "Red Cap", "hat-fedora"], ["face", "Face", "Shades", "sunglasses"], ["neck", "Neck", "Scarf", "necklace"], ["back", "Back", "Backpack", "bag-personal"], ["waist", "Waist", "Gold Belt", "minus-box"], ["shoulder", "Shoulder", "Purple Buddy", "ghost"], ["front", "Front", "Badge", "shield-star"], ["gear", "Gear", "Sword", "sword"]],
  Backgrounds: [["background", "Background", "Purple Night", "image"]],
  Animations: [["anim", "Animation", "Float", "run"]],
  Emotes: [["emote", "Emote", "Wave", "human-handsup"]],
  Makeup: [["makeup", "Makeup", "Blush", "lipstick"]],
};

export default function AvatarScreen() {
  const router = useRouter();
  const { user, refresh } = useAuth();
  const ref = useRef<Game3DHandle>(null);
  const [c, setC] = useState<AvatarColors | null>(null);

  const [tab, setTab] = useState("Body");
  const [sub, setSub] = useState(0);
  const [thumbs, setThumbs] = useState<Record<string, string>>({});

  const [shop, setShop] = useState<{ owned: string[]; coins: number; prices: Record<string, number> } | null>(null);
  const [error, setError] = useState("");
  const latest = useRef<AvatarColors | null>(null);

  useEffect(() => {
    (async () => {
      const local = await loadColors();
      try {
        const r = await api<{ avatar: AvatarColors | null; owned: string[]; coins: number; prices: Record<string, number> }>("/avatar");
        setShop(r);
        const next = r.avatar ?? { ...local, items: (local.items ?? "").split(",").filter((i) => !r.prices[i]).join(",") };
        const fixed = { ...next, shirt: DEFAULT_COLORS.shirt, pants: DEFAULT_COLORS.pants };
        latest.current = fixed;
        saveColors(fixed);
        setC(fixed);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Something went wrong.");
        latest.current = local;
        setC(local);
      }
    })();
  }, []);

  const upload = async (head: string) => {
    try {
      await api("/avatar", { method: "POST", body: { avatar: latest.current, head } });
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save your avatar.");
    }
  };

  const pick = (key: keyof AvatarColors, value: string) => {
    if (!c) return;
    const next = { ...c, [key]: value };
    latest.current = next;
    setC(next);
    ref.current?.setColors(next);
    saveColors(next);
  };
  const worn = (c?.items ?? "").split(",").filter(Boolean);
  const toggle = async (id: string) => {
    setError("");
    const price = shop?.prices[id];
    if (price && !shop.owned.includes(id)) {
      try {
        setShop(await api("/avatar/buy", { method: "POST", body: { item: id } }));
        await refresh();
      } catch (e) {
        setError(e instanceof Error ? e.message : "Purchase failed.");
        return;
      }
    }
    const clash: Record<string, string> = { top: "shirtc", shirtc: "top", bottom: "pantsc", pantsc: "bottom" };
    const next = worn.includes(id) ? worn.filter((x) => x !== id) : [...worn.filter((x) => x !== clash[id]), id];
    pick("items", next.join(","));
  };
  const [id, label, item, icon] = CATS[tab][sub];
  const art = (key: string, name: string, size: number) =>
    thumbs[key] ? <Image source={{ uri: thumbs[key] }} style={{ width: size, height: size }} /> : <MaterialCommunityIcons name={name as never} size={size * 0.65} color="#fff" />;
  const swatches = tab === "Body" ? (["skin", SKINS] as const) : null;
  const tile = { borderRadius: 8, backgroundColor: "#2b2d31", alignItems: "center" as const, justifyContent: "center" as const, borderWidth: 2 };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#121214" }}>
      <View style={{ height: "44%" }}>
        {c ? <Game3D ref={ref} mode="preview" colors={c} name={user?.username ?? "Player"} onMessage={(m) => { try { const j = JSON.parse(m); if (j.thumbs) setThumbs(j.thumbs); if (j.head) upload(j.head); } catch {} }} /> : null}
        <Pressable onPress={() => router.back()} style={{ position: "absolute", top: 8, left: 8, padding: 8 }}>
          <Ionicons name="chevron-back" size={28} color="#fff" />
        </Pressable>
        <Text style={{ position: "absolute", top: 14, alignSelf: "center", color: "#fff", fontWeight: "700", backgroundColor: "rgba(255,255,255,0.15)", paddingHorizontal: 14, paddingVertical: 6, borderRadius: 8, overflow: "hidden" }}>Customize</Text>
        <Text onPress={() => router.push("/rokur")} style={{ position: "absolute", top: 14, right: 12, color: "#fff", fontWeight: "800" }}>{shop?.coins ?? 0} Rokur</Text>
      </View>
      <View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          {Object.keys(CATS).map((t) => (
            <Pressable key={t} onPress={() => { setTab(t); setSub(0); }} style={{ marginHorizontal: 11, paddingVertical: 12, borderBottomWidth: 2, borderBottomColor: t === tab ? "#fff" : "transparent" }}>
              <Text style={{ color: t === tab ? "#fff" : colors.muted, fontWeight: "700" }}>{t}</Text>
            </Pressable>
          ))}
        </ScrollView>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ padding: 10, gap: 10 }}>
          {CATS[tab].map(([key, name, , ic], i) => (
            <Pressable key={key} onPress={() => setSub(i)} style={{ alignItems: "center", width: 68 }}>
              <View style={[tile, { width: 64, height: 64, borderColor: i === sub ? "#fff" : "#2b2d31" }]}>
                <MaterialCommunityIcons name={ic as never} size={32} color="#fff" />
              </View>
              <Text numberOfLines={1} style={{ color: colors.muted, fontSize: 11, marginTop: 4 }}>{name}</Text>
            </Pressable>
          ))}
        </ScrollView>
      </View>
      <ScrollView contentContainerStyle={{ padding: 12 }}>
        <Pressable onPress={() => toggle(id)} accessibilityLabel={`${item} ${label}`} style={[tile, { width: 112, height: 128, borderColor: worn.includes(id) ? "#fff" : "#2b2d31" }]}>
          {art(id, icon, 88)}
          <Text numberOfLines={1} style={{ color: worn.includes(id) ? "#111" : "#fff", backgroundColor: worn.includes(id) ? "#fff" : "transparent", alignSelf: "stretch", textAlign: "center", fontSize: 12, fontWeight: "700", paddingVertical: 4 }}>{item}</Text>
        </Pressable>
        {shop?.prices[id] && !shop.owned.includes(id) ? (
          <Text style={{ color: "#fff", fontWeight: "700", marginTop: 6 }}>Tap to buy: {shop.prices[id]} Rokur</Text>
        ) : null}
        {error ? <Text style={{ color: colors.red, marginTop: 6 }}>{error}</Text> : null}
        {tab === "Body" ? (
          <View style={{ flexDirection: "row", gap: 10, marginTop: 14 }}>
            {[["m", "Male"], ["f", "Female"]].map(([v, t]) => (
              <Pressable key={v} onPress={() => pick("gender", v)} style={[tile, { flex: 1, height: 44, borderColor: (c?.gender ?? "m") === v ? "#fff" : "#2b2d31" }]}>
                <Text style={{ color: "#fff", fontWeight: "700" }}>{t}</Text>
              </Pressable>
            ))}
          </View>
        ) : null}
        {swatches ? (
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12, marginVertical: 14 }}>
            {swatches[1].map((o) => (
              <Pressable key={o} onPress={() => pick(swatches[0], o)} style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: o, borderWidth: c?.[swatches[0]] === o ? 3 : 1, borderColor: "#888" }} />
            ))}
          </View>
        ) : null}
        <Button title="Reset" variant="secondary" onPress={() => { setC(DEFAULT_COLORS); saveColors(DEFAULT_COLORS); ref.current?.setColors(DEFAULT_COLORS); }} />
      </ScrollView>
    </SafeAreaView>
  );
}
