import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React from "react";
import { Text, View } from "react-native";
import { Pressable } from "./Tap";
import { colors } from "./theme";

export function Header({ title, right }: { title: string; right?: React.ReactNode }) {
  const router = useRouter();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", paddingHorizontal: 12, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.card }}>
      <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))} hitSlop={12} style={{ padding: 6 }}>
        <Ionicons name="chevron-back" size={28} color="#fff" />
      </Pressable>
      <Text style={{ color: "#fff", fontSize: 20, fontWeight: "800", flex: 1, marginLeft: 6 }} numberOfLines={1}>{title}</Text>
      {right}
    </View>
  );
}
