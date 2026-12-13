import { useRouter } from "expo-router";
import React, { useEffect, useRef, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { AvatarColors, DEFAULT_COLORS, loadColors, PANTS, saveColors, SHIRTS, SKINS } from "../src/avatar";
import { useAuth } from "../src/auth";
import { Game3D } from "../src/Game3D";
import { Game3DHandle } from "../src/avatar";
import { Header } from "../src/Header";
import { colors } from "../src/theme";
import { Button } from "../src/ui";

const CATS: Record<string, string[][]> = {
  Body: [["hair", "Hair", "Brown Hair"], ["head", "Head", "Neck Ring"], ["build", "Build", "Tall"]],
  Clothing: [["top", "Top", "Black Jacket"], ["bottom", "Bottom", "Denim Shorts"], ["outerwear", "Outerwear", "Red Coat"], ["shoes", "Shoes", "White Sneakers"], ["shirtc", "Shirt Classic", "Teal Shirt"], ["pantsc", "Pants Classic", "Olive Pants"], ["tshirt", "T-Shirt", "Gold Logo"]],
  Accessories: [["hat", "Hat", "Red Cap"], ["face", "Face", "Shades"], ["neck", "Neck", "Scarf"], ["back", "Back", "Backpack"], ["waist", "Waist", "Gold Belt"], ["shoulder", "Shoulder", "Purple Buddy"], ["front", "Front", "Badge"], ["gear", "Gear", "Sword"]],
  Backgrounds: [["background", "Background", "Purple Night"]],
  Animations: [["anim", "Animation", "Float"]],
  Emotes: [["emote", "Emote", "Wave"]],
  Makeup: [["makeup", "Makeup", "Blush"]],
};

export default function AvatarScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const ref = useRef<Game3DHandle>(null);
  const [c, setC] = useState<AvatarColors | null>(null);

  const [tab, setTab] = useState("Body");
  const [sub, setSub] = useState(0);

  useEffect(() => {
    loadColors().then(setC);
  }, []);

  const pick = (key: keyof AvatarColors, value: string) => {
    if (!c) return;
    const next = { ...c, [key]: value };
    setC(next);
    ref.current?.setColors(next);
  };
  const worn = (c?.items ?? "").split(",").filter(Boolean);
  const toggle = (id: string) => {
    const clash: Record<string, string> = { top: "shirtc", shirtc: "top", bottom: "pantsc", pantsc: "bottom" };
    const next = worn.includes(id) ? worn.filter((x) => x !== id) : [...worn.filter((x) => x !== clash[id]), id];
    if (c) pick("items", next.join(","));
  };
  const chip = (on: boolean) => ({ paddingHorizontal: 14, paddingVertical: 8, borderRadius: 18, backgroundColor: on ? colors.blue : colors.card });
  const swatches = tab === "Body" ? (["skin", SKINS] as const) : tab === "Clothing" ? ([sub === 1 ? "pants" : "shirt", sub === 1 ? PANTS : SHIRTS] as const) : null;

  return (
    <SafeAreaView style={{ flex: 1 }}>
      <Header title="Avatar" />
      <View style={{ height: 320 }}>{c ? <Game3D ref={ref} mode="preview" colors={c} name={user?.username ?? "Player"} /> : null}</View>
      <View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, padding: 10 }}>
          {Object.keys(CATS).map((t) => (
            <Pressable key={t} style={chip(t === tab)} onPress={() => { setTab(t); setSub(0); }}>
              <Text style={{ color: "#fff", fontWeight: "700" }}>{t}</Text>
            </Pressable>
          ))}
        </ScrollView>
      </View>
      <ScrollView contentContainerStyle={{ padding: 16 }}>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10, marginBottom: 16 }}>
          {CATS[tab].map(([id, label, item], i) => (
            <Pressable key={id} onPress={() => { setSub(i); toggle(id); }} style={{ width: 100, height: 90, borderRadius: 12, padding: 6, alignItems: "center", justifyContent: "center", backgroundColor: colors.card, borderWidth: 2, borderColor: worn.includes(id) ? "#fff" : colors.card }}>
              <Text style={{ color: "#fff", fontWeight: "800", textAlign: "center" }}>{item}</Text>
              <Text style={{ color: colors.muted, fontSize: 12, marginTop: 4 }}>{label}</Text>
            </Pressable>
          ))}
        </View>
        {swatches ? (
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12, marginBottom: 16 }}>
            {swatches[1].map((o) => (
              <Pressable key={o} onPress={() => pick(swatches[0], o)} style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: o, borderWidth: c?.[swatches[0]] === o ? 3 : 1, borderColor: "#888" }} />
            ))}
          </View>
        ) : null}
        <Button title="Save" onPress={async () => { if (c) await saveColors(c); router.back(); }} />
        <Button title="Reset" variant="secondary" onPress={() => { setC(DEFAULT_COLORS); ref.current?.setColors(DEFAULT_COLORS); }} />
      </ScrollView>
    </SafeAreaView>
  );
}
