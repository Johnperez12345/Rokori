import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { Tabs } from "expo-router";
import React from "react";
import { useAuth } from "../../src/auth";
import { useBadges } from "../../src/badges";
import { colors } from "../../src/theme";

type IconName = React.ComponentProps<typeof Ionicons>["name"];
const icon = (on: IconName, off: IconName) =>
  function TabIcon({ color, size, focused }: { color: string; size: number; focused: boolean }) {
    return <Ionicons name={focused ? on : off} size={size + 4} color={color} />;
  };

export default function TabsLayout() {
  const { user } = useAuth();
  const { badges } = useBadges();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: "#fff",
        tabBarInactiveTintColor: colors.muted,
        tabBarStyle: { backgroundColor: colors.bg, borderTopColor: colors.card, height: 68, paddingTop: 6 },
        tabBarLabelStyle: { fontSize: 13, fontWeight: "600" },
        sceneStyle: { backgroundColor: colors.bg },
      }}
    >
      <Tabs.Screen name="index" options={{ title: "Home", tabBarIcon: icon("home", "home-outline") }} />
      <Tabs.Screen name="moments" options={{ title: "Moments", tabBarIcon: icon("play-circle", "play-circle-outline") }} />
      <Tabs.Screen
        name="chat"
        options={{
          title: "Chat",
          tabBarIcon: icon("chatbubble", "chatbubble-outline"),
          // small blue badge when a friend messaged you
          tabBarBadge: badges.unreadMessages > 0 ? (badges.unreadMessages > 99 ? "99+" : badges.unreadMessages) : undefined,
          tabBarBadgeStyle: { backgroundColor: colors.blue, color: "#fff", fontSize: 11, fontWeight: "700", minWidth: 18, height: 18, lineHeight: 17, borderRadius: 9 },
        }}
      />
      <Tabs.Screen
        name="me"
        options={{
          title: "Me",
          tabBarIcon: ({ focused }) => (
            <Image
              source={user?.avatarUrl ? { uri: user.avatarUrl } : undefined}
              style={{ width: 30, height: 30, borderRadius: 15, borderWidth: focused ? 2 : 0, borderColor: "#fff", backgroundColor: colors.card }}
            />
          ),
        }}
      />
    </Tabs>
  );
}
