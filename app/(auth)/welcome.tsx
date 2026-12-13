import { useRouter } from "expo-router";
import React from "react";
import { Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { APP_NAME, colors } from "../../src/theme";
import { Button } from "../../src/ui";

export default function Welcome() {
  const router = useRouter();
  return (
    <SafeAreaView style={{ flex: 1, padding: 24, justifyContent: "space-between" }}>
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
        <Text style={{ color: "#fff", fontSize: 48, fontWeight: "900", letterSpacing: 2 }}>{APP_NAME.toUpperCase()}</Text>
        <Text style={{ color: colors.muted, fontSize: 17, marginTop: 10 }}>Play. Create. Hang out with friends.</Text>
      </View>
      <View>
        <Button title="Sign Up" onPress={() => router.push("/signup")} />
        <Button title="Log In" variant="secondary" onPress={() => router.push("/login")} />
      </View>
    </SafeAreaView>
  );
}
