import { useLocalSearchParams } from "expo-router";
import React from "react";
import { Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Header } from "../src/Header";
import { colors } from "../src/theme";

export default function Soon() {
  const { title } = useLocalSearchParams<{ title?: string }>();
  return (
    <SafeAreaView style={{ flex: 1 }}>
      <Header title={title ?? "Coming soon"} />
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: 24 }}>
        <Text style={{ color: "#fff", fontSize: 22, fontWeight: "800" }}>Coming soon</Text>
        <Text style={{ color: colors.muted, marginTop: 8, textAlign: "center" }}>This feature isn't built yet.</Text>
      </View>
    </SafeAreaView>
  );
}
