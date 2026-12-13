import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import React from "react";
import { Modal, ScrollView, Text, View } from "react-native";
import { Pressable } from "../Tap";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAuth } from "../auth";
import { cap, useBadges } from "../badges";
import { colors } from "../theme";

type Icon = React.ComponentProps<typeof Ionicons>["name"];
const soon = (t: string) => `/soon?title=${encodeURIComponent(t)}`;
const ITEMS: { icon: Icon; label: string; path: string }[] = [
  { icon: "play-circle-outline", label: "Continue Playing", path: "" },
  { icon: "people-outline", label: "Friends", path: "/friends" },
  { icon: "people-circle-outline", label: "Communities", path: soon("Communities") },
  { icon: "shirt-outline", label: "Inventory", path: "/avatar" },
  { icon: "swap-horizontal-outline", label: "Trades", path: soon("Trades") },
  { icon: "mail-outline", label: "Messages", path: "/chat" },
  { icon: "star-outline", label: "Rokori Plus", path: soon("Rokori Plus") },
  { icon: "gift-outline", label: "Buy Gift Cards", path: soon("Gift Cards") },
  { icon: "settings-outline", label: "Settings", path: "/settings" },
  { icon: "shield-checkmark-outline", label: "Help & Safety", path: soon("Help & Safety") },
  { icon: "school-outline", label: "Learn", path: soon("Learn") },
  { icon: "construct-outline", label: "Create", path: soon("Create") },
];

export function Drawer({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const router = useRouter();
  const { user, logout } = useAuth();
  const { badges } = useBadges();
  const badgeFor = (label: string) => (label === "Friends" ? badges.friendRequests : label === "Messages" ? badges.unreadMessages : 0);
  const go = (path: string) => {
    onClose();
    if (path) router.push(path as never);
  };
  const out = async () => {
    onClose();
    await logout();
    router.replace("/welcome");
  };
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={{ flex: 1, flexDirection: "row" }}>
        <SafeAreaView style={{ width: "78%", backgroundColor: "#1b1c1f" }}>
          <ScrollView contentContainerStyle={{ padding: 18 }}>
            <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 18 }}>
              <Image source={user?.avatarUrl ? { uri: user.avatarUrl } : undefined} style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: colors.card }} />
              <Text style={{ color: "#fff", fontSize: 18, fontWeight: "800", marginLeft: 12 }}>{user?.username}</Text>
            </View>
            {ITEMS.map((i) => (
              <Pressable key={i.label} onPress={() => go(i.path)} style={{ flexDirection: "row", alignItems: "center", paddingVertical: 13 }}>
                <Ionicons name={i.icon} size={24} color="#fff" />
                <Text style={{ color: "#fff", fontSize: 17, marginLeft: 16 }}>{i.label}</Text>
                {badgeFor(i.label) > 0 ? (
                  <View style={{ marginLeft: 10, backgroundColor: colors.blue, borderRadius: 10, minWidth: 20, height: 20, alignItems: "center", justifyContent: "center", paddingHorizontal: 5 }}>
                    <Text style={{ color: "#fff", fontSize: 11, fontWeight: "800" }}>{cap(badgeFor(i.label))}</Text>
                  </View>
                ) : null}
              </Pressable>
            ))}
            <Pressable onPress={out} style={{ backgroundColor: colors.card, borderRadius: 12, padding: 14, alignItems: "center", marginTop: 18 }}>
              <Text style={{ color: "#fff", fontWeight: "700", fontSize: 16 }}>Switch Accounts</Text>
            </Pressable>
            <Pressable onPress={() => go(soon("Quick Sign-in"))} style={{ backgroundColor: colors.card, borderRadius: 12, padding: 14, alignItems: "center", marginTop: 10 }}>
              <Text style={{ color: "#fff", fontWeight: "700", fontSize: 16 }}>Quick Sign-in</Text>
            </Pressable>
            <Pressable onPress={out} style={{ backgroundColor: colors.card, borderRadius: 12, padding: 14, alignItems: "center", marginTop: 10 }}>
              <Text style={{ color: "#fff", fontWeight: "700", fontSize: 16 }}>Log Out</Text>
            </Pressable>
          </ScrollView>
        </SafeAreaView>
        <Pressable noAnim style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.55)" }} onPress={onClose} />
      </View>
    </Modal>
  );
}
