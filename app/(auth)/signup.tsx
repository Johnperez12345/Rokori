import { Link } from "expo-router";
import React, { useEffect, useMemo, useState } from "react";
import { ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAuth } from "../../src/auth";
import { colors } from "../../src/theme";
import { Button, ErrorText, Field, Select } from "../../src/ui";
import { api } from "../../src/api";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const opt = (n: number, from: number) => Array.from({ length: n }, (_, i) => ({ label: String(from + i), value: String(from + i) }));

export default function SignUp() {
  const { signup } = useAuth();
  const thisYear = new Date().getFullYear();
  const [month, setMonth] = useState("");
  const [day, setDay] = useState("");
  const [year, setYear] = useState("");
  const [username, setUsername] = useState("");
  const [avail, setAvail] = useState<{ ok: boolean; text: string } | null>(null);
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const years = useMemo(() => Array.from({ length: 100 }, (_, i) => ({ label: String(thisYear - i), value: String(thisYear - i) })), [thisYear]);
  const birthdate = month && day && year ? `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}` : "";
  const age = birthdate ? Math.floor((Date.now() - new Date(birthdate).getTime()) / (365.25 * 86400000)) : null;

  useEffect(() => {
    setAvail(null);
    if (username.length < 3) return;
    const t = setTimeout(async () => {
      try {
        const r = await api<{ available: boolean; reason: string | null }>(`/auth/username-available?username=${encodeURIComponent(username)}`);
        setAvail({ ok: r.available, text: r.available ? "Username available" : r.reason ?? "Username not available" });
      } catch {}
    }, 400);
    return () => clearTimeout(t);
  }, [username]);

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      await signup(username.trim(), password, birthdate);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={{ padding: 24 }} keyboardShouldPersistTaps="handled">
        <Text style={{ color: "#fff", fontSize: 30, fontWeight: "800", marginBottom: 24 }}>Sign Up</Text>
        <Text style={{ color: colors.muted, fontSize: 13, fontWeight: "600", marginBottom: 6 }}>Birthday</Text>
        <View style={{ flexDirection: "row", gap: 8, marginBottom: 14 }}>
          <Select label="Month" value={month} onChange={setMonth} options={MONTHS.map((m, i) => ({ label: m, value: String(i + 1) }))} flex={1.2} />
          <Select label="Day" value={day} onChange={setDay} options={opt(31, 1)} />
          <Select label="Year" value={year} onChange={setYear} options={years} flex={1.2} />
        </View>
        {age !== null && age < 13 ? (
          <Text style={{ color: colors.muted, marginBottom: 14, fontSize: 13 }}>Accounts under 13 have chat turned off to stay safe.</Text>
        ) : null}
        <Field label="Username" value={username} onChangeText={setUsername} hint={avail} />
        <Field label="Password" value={password} onChangeText={setPassword} secure />
        <Text style={{ color: colors.muted, fontSize: 12, marginBottom: 14 }}>
          At least 8 characters, no spaces, and it can't contain your username.
        </Text>
        <ErrorText>{error}</ErrorText>
        <Button title="Sign Up" onPress={submit} loading={busy} disabled={!birthdate || !username || !password || avail?.ok === false} />
        <Text style={{ color: colors.muted, fontSize: 12, textAlign: "center", marginTop: 14 }}>
          By tapping Sign Up you agree to the Terms of Use and Privacy Policy.
        </Text>
        <Text style={{ color: colors.muted, textAlign: "center", marginTop: 24, fontSize: 15 }}>
          Already have an account?{" "}
          <Link href="/login" style={{ color: colors.green, fontWeight: "700" }}>
            Log In
          </Link>
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}
