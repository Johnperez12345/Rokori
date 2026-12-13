import { useRouter } from "expo-router";
import React, { useState } from "react";
import { ScrollView, Text } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { api } from "../src/api";
import { useAuth } from "../src/auth";
import { Header } from "../src/Header";
import { colors } from "../src/theme";
import { Button, ErrorText, Field } from "../src/ui";

export default function Settings() {
  const { user, logout } = useAuth();
  const router = useRouter();
  const [cur, setCur] = useState("");
  const [next, setNext] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const change = async () => {
    setBusy(true); setErr(null); setMsg(null);
    try {
      await api("/account/password", { method: "POST", body: { currentPassword: cur, newPassword: next } });
      setMsg("Password updated."); setCur(""); setNext("");
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1 }}>
      <Header title="Settings" />
      <ScrollView contentContainerStyle={{ padding: 20 }} keyboardShouldPersistTaps="handled">
        <Text style={{ color: colors.muted, marginBottom: 20 }}>Signed in as {user?.username} · age {user?.age}</Text>
        <Text style={{ color: "#fff", fontSize: 20, fontWeight: "800", marginBottom: 12 }}>Change password</Text>
        <Field label="Current password" value={cur} onChangeText={setCur} secure />
        <Field label="New password" value={next} onChangeText={setNext} secure />
        <ErrorText>{err}</ErrorText>
        {msg ? <Text style={{ color: colors.green, marginBottom: 12 }}>{msg}</Text> : null}
        <Button title="Update password" onPress={change} loading={busy} disabled={!cur || !next} />
        <Button title="Log out" variant="secondary" onPress={async () => { await logout(); router.replace("/welcome"); }} />
      </ScrollView>
    </SafeAreaView>
  );
}
