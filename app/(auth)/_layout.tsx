import { Stack } from "expo-router";
import React from "react";
import { colors } from "../../src/theme";

export const unstable_settings = { initialRouteName: "welcome" };

export default function AuthLayout() {
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }} />;
}
