import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import React from "react";
import { ActivityIndicator, View } from "react-native";
import { AuthProvider, useAuth } from "../src/auth";
import { BadgeProvider } from "../src/badges";
import { colors } from "../src/theme";

function Root() {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg, alignItems: "center", justifyContent: "center" }}>
        <ActivityIndicator color="#fff" />
      </View>
    );
  }
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
      <Stack.Protected guard={!!user}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="game/[id]" />
        <Stack.Screen name="play/[id]" options={{ animation: "fade", gestureEnabled: false }} />
        <Stack.Screen name="search" />
        <Stack.Screen name="notifications" />
        <Stack.Screen name="friends" />
        <Stack.Screen name="servers/[id]" />
        <Stack.Screen name="studio/index" />
        <Stack.Screen name="studio/[id]" />
        <Stack.Screen name="thread/[userId]" />
        <Stack.Screen name="avatar" />
        <Stack.Screen name="settings" />
        <Stack.Screen name="soon" />
      </Stack.Protected>
      <Stack.Protected guard={!user}>
        <Stack.Screen name="(auth)" />
      </Stack.Protected>
    </Stack>
  );
}

export default function Layout() {
  return (
    <AuthProvider>
      <StatusBar style="light" />
      <BadgeProvider>
        <Root />
      </BadgeProvider>
    </AuthProvider>
  );
}
