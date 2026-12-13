import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useState } from "react";
import { ScrollView, Text, View } from "react-native";
import { Pressable } from "../src/Tap";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAuth } from "../src/auth";
import { colors } from "../src/theme";

const PACKS = [["22,500", "P13.6K"], ["10,000", "P6,800.00"], ["4,500", "P3,400.00"], ["3,150", "P1,990.00"], ["2,200", "P1,700.00"], ["1,700", "P1,360.00"], ["1,200", "P1,020.00"], ["960", "P840.00"], ["800", "P680.00"], ["560", "P490.00"], ["400", "P350.00"], ["240", "P210.00"], ["80", "P70.00"]];

export default function Rokur() {
  const router = useRouter();
  const { user } = useAuth();
  const [note, setNote] = useState("");
  const white = { color: "#fff", fontWeight: "700" as const };
  return (
    <SafeAreaView style={{ flex: 1 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 14, padding: 14 }}>
        <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))}>
          <Ionicons name="close" size={28} color="#fff" />
        </Pressable>
        <Ionicons name="disc-outline" size={20} color="#fff" />
        <Text style={[white, { fontSize: 18 }]}>{user?.coins ?? 0}</Text>
      </View>
      <ScrollView contentContainerStyle={{ padding: 14 }}>
        <Text style={[white, { fontSize: 20 }]}>Rokur packages</Text>
        <Text style={{ color: colors.muted, marginVertical: 8 }}>Real-money purchases are not available yet.</Text>
        <View style={{ backgroundColor: "#1b1c1f", borderRadius: 14, paddingHorizontal: 14 }}>
          {PACKS.map(([amount, price]) => (
            <View key={amount} style={{ flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 8 }}>
              <Ionicons name="disc-outline" size={16} color="#fff" />
              <Text style={[white, { flex: 1 }]}>{amount}</Text>
              <Pressable onPress={() => setNote("Purchases are not available yet. You were not charged.")} style={{ width: 104, paddingVertical: 8, borderRadius: 8, alignItems: "center", backgroundColor: amount === "80" ? colors.blue : "#393b3d" }}>
                <Text style={white}>{price}</Text>
              </Pressable>
            </View>
          ))}
        </View>
      </ScrollView>
      {note ? <Text style={{ backgroundColor: "#fff", color: "#111", padding: 14 }}>{note}</Text> : null}
    </SafeAreaView>
  );
}
