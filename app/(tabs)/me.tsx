import { Image } from "expo-image";
import { useRouter } from "expo-router";
import React from "react";
import { Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAuth } from "../../src/auth";
import { colors } from "../../src/theme";
import { Button } from "../../src/ui";

export default function Me() {
  const { user, logout } = useAuth();
  const router = useRouter();
  return (
    <SafeAreaView style={{ flex: 1, padding: 24 }}>
      <View style={{ alignItems: "center", marginTop: 24, marginBottom: 32 }}>
        <Image
          source={user?.avatarUrl ? { uri: user.avatarUrl } : undefined}
          style={{ width: 110, height: 110, borderRadius: 55, backgroundColor: colors.card }}
        />
        <Text style={{ color: "#fff", fontSize: 24, fontWeight: "800", marginTop: 14 }}>{user?.username}</Text>
        <Text style={{ color: colors.muted, marginTop: 4 }}>{user?.coins ?? 0} Kori</Text>
      </View>
      <Button
        title="Log out"
        variant="secondary"
        onPress={async () => {
          await logout();
          router.replace("/welcome");
        }}
      />
    </SafeAreaView>
  );
}
