import React from "react";
import { Text } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { colors } from "../../src/theme";

export default function Chat() {
  return (
    <SafeAreaView style={{ flex: 1, padding: 24 }}>
      <Text style={{ color: "#fff", fontSize: 28, fontWeight: "800" }}>Chat</Text>
      <Text style={{ color: colors.muted, marginTop: 8 }}>Coming soon.</Text>
    </SafeAreaView>
  );
}
