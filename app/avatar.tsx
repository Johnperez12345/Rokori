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

export default function AvatarScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const ref = useRef<Game3DHandle>(null);
  const [c, setC] = useState<AvatarColors | null>(null);

  useEffect(() => {
    loadColors().then(setC);
  }, []);

  const pick = (key: keyof AvatarColors, value: string) => {
    if (!c) return;
    const next = { ...c, [key]: value };
    setC(next);
    ref.current?.setColors(next);
  };
  const Row = ({ label, k, options }: { label: string; k: keyof AvatarColors; options: string[] }) => (
    <View style={{ marginBottom: 16 }}>
      <Text style={{ color: colors.muted, fontWeight: "700", marginBottom: 8 }}>{label}</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>
        {options.map((o) => (
          <Pressable key={o} onPress={() => pick(k, o)} style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: o, borderWidth: c?.[k] === o ? 3 : 1, borderColor: c?.[k] === o ? "#fff" : colors.card }} />
        ))}
      </View>
    </View>
  );

  return (
    <SafeAreaView style={{ flex: 1 }}>
      <Header title="Avatar" />
      <View style={{ height: 340 }}>{c ? <Game3D ref={ref} mode="preview" colors={c} name={user?.username ?? "Player"} /> : null}</View>
      <ScrollView contentContainerStyle={{ padding: 16 }}>
        <Row label="Skin" k="skin" options={SKINS} />
        <Row label="Shirt" k="shirt" options={SHIRTS} />
        <Row label="Pants" k="pants" options={PANTS} />
        <Button title="Save" onPress={async () => { if (c) await saveColors(c); router.back(); }} />
        <Button title="Reset" variant="secondary" onPress={() => { setC(DEFAULT_COLORS); ref.current?.setColors(DEFAULT_COLORS); }} />
      </ScrollView>
    </SafeAreaView>
  );
}
