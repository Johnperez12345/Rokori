import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams } from "expo-router";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { FlatList, KeyboardAvoidingView, Platform, Text, TextInput, View } from "react-native";
import { Pressable } from "../../src/Tap";
import { SafeAreaView } from "react-native-safe-area-context";
import { api, Friend } from "../../src/api";
import { useBadges } from "../../src/badges";
import { Header } from "../../src/Header";
import { colors } from "../../src/theme";

type Msg = { id: number; body: string; fromMe: boolean };

export default function Thread() {
  const { userId } = useLocalSearchParams<{ userId: string }>();
  const [other, setOther] = useState<Friend | null>(null);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const list = useRef<FlatList<Msg>>(null);
  const { refresh: refreshBadges } = useBadges();

  const load = useCallback(async () => {
    try {
      const r = await api<{ user: Friend; messages: Msg[] }>(`/messages/${userId}`);
      setOther(r.user);
      setMsgs((old) => (old.length === r.messages.length && old[old.length - 1]?.id === r.messages[r.messages.length - 1]?.id ? old : r.messages));
      refreshBadges(); // opening the chat marks it read, so the blue badge goes away
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
    }
  }, [userId, refreshBadges]);
  useEffect(() => {
    load();
    const t = setInterval(load, 4000); // new messages from your friend show up while you're here
    return () => clearInterval(t);
  }, [load]);

  const send = async () => {
    const body = text.trim();
    if (!body) return;
    setText("");
    try {
      const r = await api<{ messages: Msg[] }>(`/messages/${userId}`, { method: "POST", body: { body } });
      setMsgs((m) => [...m, ...r.messages]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
    }
  };

  return (
    <SafeAreaView style={{ flex: 1 }}>
      <Header title={other?.username ?? "Chat"} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        {error ? <Text style={{ color: colors.red, padding: 16 }}>{error}</Text> : null}
        <FlatList
          ref={list}
          data={msgs}
          keyExtractor={(m) => String(m.id)}
          contentContainerStyle={{ padding: 16, gap: 8 }}
          onContentSizeChange={() => list.current?.scrollToEnd({ animated: true })}
          renderItem={({ item }) => (
            <View style={{ alignSelf: item.fromMe ? "flex-end" : "flex-start", maxWidth: "78%", backgroundColor: item.fromMe ? colors.blue : colors.card, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 9 }}>
              <Text style={{ color: "#fff", fontSize: 16 }}>{item.body}</Text>
            </View>
          )}
        />
        <View style={{ flexDirection: "row", padding: 12, gap: 8, borderTopWidth: 1, borderTopColor: colors.card }}>
          <TextInput value={text} onChangeText={setText} onSubmitEditing={send} placeholder="Message" placeholderTextColor={colors.muted}
            style={{ flex: 1, backgroundColor: colors.card, color: "#fff", borderRadius: 22, paddingHorizontal: 16, height: 44 }} />
          <Pressable onPress={send} style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: colors.green, alignItems: "center", justifyContent: "center" }}>
            <Ionicons name="send" size={20} color="#fff" />
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
