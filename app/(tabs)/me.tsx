import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import React from "react";
import { ScrollView, Text, View } from "react-native";
import { Pressable } from "../../src/Tap";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAuth } from "../../src/auth";
import { colors } from "../../src/theme";

import { Verified } from "../../src/Verified";

export default function Me() {
  const { user, logout } = useAuth();
  const router = useRouter();
  const Row = ({ icon, label, onPress }: { icon: React.ComponentProps<typeof Ionicons>["name"]; label: string; onPress: () => void }) => (
    <Pressable onPress={onPress} style={{ flexDirection: "row", alignItems: "center", backgroundColor: colors.card, borderRadius: 14, padding: 16, marginBottom: 10 }}>
      <Ionicons name={icon} size={24} color="#fff" />
      <Text style={{ color: "#fff", fontSize: 17, marginLeft: 14, flex: 1 }}>{label}</Text>
      <Ionicons name="chevron-forward" size={20} color={colors.muted} />
    </Pressable>
  );
  return (
    <SafeAreaView style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={{ padding: 24 }}>
        <View style={{ alignItems: "center", marginTop: 12, marginBottom: 28 }}>
          <Image source={user?.avatarUrl ? { uri: user.avatarUrl } : undefined} style={{ width: 110, height: 110, borderRadius: 55, backgroundColor: colors.card }} />
          <Text style={{ color: "#fff", fontSize: 24, fontWeight: "800", marginTop: 14 }}>{user?.username} <Verified on={user?.verified} size={22} /></Text>
          <Text style={{ color: colors.muted, marginTop: 4 }}>{user?.coins ?? 0} Rokur</Text>
        </View>
        <Row icon="shirt-outline" label="Avatar" onPress={() => router.push("/avatar")} />
        <Row icon="people-outline" label="Friends" onPress={() => router.push("/friends")} />
        <Row icon="notifications-outline" label="Notifications" onPress={() => router.push("/notifications")} />
        <Row icon="settings-outline" label="Settings" onPress={() => router.push("/settings")} />
        <Row icon="log-out-outline" label="Log out" onPress={async () => { await logout(); router.replace("/welcome"); }} />
      </ScrollView>
    </SafeAreaView>
  );
}
