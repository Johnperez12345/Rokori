import { Link } from "expo-router";
import React, { useState } from "react";
import { ScrollView, Text } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAuth } from "../../src/auth";
import { colors } from "../../src/theme";
import { Button, ErrorText, Field } from "../../src/ui";

export default function Login() {
  const { login } = useAuth();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      await login(username.trim(), password);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Incorrect username or password. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={{ padding: 24 }} keyboardShouldPersistTaps="handled">
        <Text style={{ color: "#fff", fontSize: 30, fontWeight: "800", marginBottom: 24 }}>Log In</Text>
        <Field label="Username" value={username} onChangeText={setUsername} />
        <Field label="Password" value={password} onChangeText={setPassword} secure />
        <ErrorText>{error}</ErrorText>
        <Button title="Log In" onPress={submit} loading={busy} disabled={!username || !password} />
        <Link href="/recover" style={{ color: colors.muted, textAlign: "center", marginTop: 18, fontSize: 15 }}>
          Forgot password or username?
        </Link>
        <Text style={{ color: colors.muted, textAlign: "center", marginTop: 28, fontSize: 15 }}>
          Don't have an account?{" "}
          <Link href="/signup" style={{ color: colors.green, fontWeight: "700" }}>
            Sign Up
          </Link>
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}
