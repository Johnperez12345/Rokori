import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { Animated, FlatList, Keyboard, Platform, Text, TextInput, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { api, Friend } from "./api";
import { colors } from "./theme";
import { Pressable } from "./Tap";

type Convo = { user: Friend; lastMessage: { body: string; fromMe: boolean } | null; unread: number };
type Msg = { id: number; body: string; fromMe: boolean };

/**
 * "Friends" chat that opens ON TOP of the game (like the Roblox app), so you never leave the server.
 * Tabs: Here (the in-game chat, handled by the 3D page) | Friends (this panel).
 */
export function GameChat({ enabled, onHere, onClose }: { enabled: boolean; onHere: () => void; onClose: () => void }) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [convos, setConvos] = useState<Convo[] | null>(null);
  const [open, setOpen] = useState<Friend | null>(null);
  const [kb, setKb] = useState(0);
  const pop = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.spring(pop, { toValue: 1, speed: 20, bounciness: 6, useNativeDriver: Platform.OS !== "web" }).start();
    const show = Keyboard.addListener(Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow", (e) => setKb(e.endCoordinates.height));
    const hide = Keyboard.addListener(Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide", () => setKb(0));
    return () => {
      show.remove();
      hide.remove();
    };
  }, [pop]);

  const loadList = useCallback(() => {
    if (!enabled) return setConvos([]);
    api<{ conversations: Convo[] }>("/conversations")
      .then((r) => setConvos(r.conversations))
      .catch(() => setConvos((o) => o ?? []));
  }, [enabled]);
  useEffect(() => {
    if (open) return;
    loadList();
    const t = setInterval(loadList, 5000);
    return () => clearInterval(t);
  }, [open, loadList]);

  const left = Math.max(12, insets.left + 4);
  return (
    <Animated.View
      style={{
        position: "absolute",
        left,
        top: insets.top + 62,
        bottom: Math.max(kb, insets.bottom) + 8,
        width: Math.min(360, width * 0.62),
        backgroundColor: "rgba(25,27,29,0.96)",
        borderRadius: 14,
        overflow: "hidden",
        opacity: pop,
        transform: [{ translateX: pop.interpolate({ inputRange: [0, 1], outputRange: [-24, 0] }) }, { scale: pop.interpolate({ inputRange: [0, 1], outputRange: [0.96, 1] }) }],
      }}
    >
      <View style={{ flexDirection: "row", alignItems: "center" }}>
        <Pressable onPress={onHere} style={{ flex: 1, paddingVertical: 11, alignItems: "center", borderBottomWidth: 2, borderBottomColor: "#555" }}>
          <Text style={{ color: "#fff", fontWeight: "700" }}>Here</Text>
        </Pressable>
        <Pressable onPress={() => setOpen(null)} style={{ flex: 1, paddingVertical: 11, alignItems: "center", borderBottomWidth: 2, borderBottomColor: "#fff" }}>
          <Text style={{ color: "#fff", fontWeight: "700" }}>Friends</Text>
        </Pressable>
        <Pressable onPress={onClose} hitSlop={8} style={{ paddingHorizontal: 12 }}>
          <Ionicons name="close" size={22} color="#fff" />
        </Pressable>
      </View>

      {open ? (
        <Thread friend={open} onBack={() => setOpen(null)} />
      ) : !enabled ? (
        <Text style={{ color: colors.muted, padding: 16 }}>Chat is turned off for accounts under 13.</Text>
      ) : (
        <FlatList
          data={convos ?? []}
          keyExtractor={(c) => String(c.user.id)}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ padding: 10 }}
          ListEmptyComponent={<Text style={{ color: colors.muted, padding: 8 }}>{convos ? "No conversations yet. Add some friends!" : "Loading..."}</Text>}
          renderItem={({ item }) => (
            <Pressable onPress={() => setOpen(item.user)} style={{ flexDirection: "row", alignItems: "center", paddingVertical: 8 }}>
              <View>
                <Image source={item.user.avatarUrl ? { uri: item.user.avatarUrl } : undefined} style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: colors.card }} />
                {item.user.isOnline ? <View style={{ position: "absolute", right: 0, bottom: 0, width: 11, height: 11, borderRadius: 6, backgroundColor: colors.green, borderWidth: 2, borderColor: "#191b1d" }} /> : null}
              </View>
              <View style={{ flex: 1, marginLeft: 10 }}>
                <Text style={{ color: "#fff", fontWeight: "700" }} numberOfLines={1}>{item.user.username}</Text>
                <Text style={{ color: colors.muted, fontSize: 12 }} numberOfLines={1}>{item.lastMessage ? `${item.lastMessage.fromMe ? "You: " : ""}${item.lastMessage.body}` : "Start chatting"}</Text>
              </View>
              {item.unread > 0 ? (
                <View style={{ backgroundColor: colors.blue, borderRadius: 10, minWidth: 20, height: 20, alignItems: "center", justifyContent: "center", paddingHorizontal: 5 }}>
                  <Text style={{ color: "#fff", fontSize: 11, fontWeight: "700" }}>{item.unread}</Text>
                </View>
              ) : null}
            </Pressable>
          )}
        />
      )}
    </Animated.View>
  );
}

function Thread({ friend, onBack }: { friend: Friend; onBack: () => void }) {
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const list = useRef<FlatList<Msg>>(null);

  const load = useCallback(async () => {
    try {
      const r = await api<{ messages: Msg[] }>(`/messages/${friend.id}`);
      setMsgs((old) => (old.length === r.messages.length && old[old.length - 1]?.id === r.messages[r.messages.length - 1]?.id ? old : r.messages));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
    }
  }, [friend.id]);
  useEffect(() => {
    load();
    const t = setInterval(load, 4000);
    return () => clearInterval(t);
  }, [load]);

  const send = async () => {
    const body = text.trim();
    if (!body) return;
    setText("");
    try {
      const r = await api<{ messages: Msg[] }>(`/messages/${friend.id}`, { method: "POST", body: { body } });
      setMsgs((m) => [...m, ...r.messages]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
    }
  };

  return (
    <View style={{ flex: 1 }}>
      <View style={{ flexDirection: "row", alignItems: "center", paddingHorizontal: 8, paddingVertical: 6 }}>
        <Pressable onPress={onBack} hitSlop={8} style={{ padding: 4 }}>
          <Ionicons name="chevron-back" size={22} color="#fff" />
        </Pressable>
        <Text style={{ color: "#fff", fontWeight: "800", marginLeft: 4, flex: 1 }} numberOfLines={1}>{friend.username}</Text>
      </View>
      <FlatList
        ref={list}
        style={{ flex: 1 }}
        data={msgs}
        keyExtractor={(m) => String(m.id)}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingHorizontal: 10, paddingBottom: 6, gap: 6 }}
        onContentSizeChange={() => list.current?.scrollToEnd({ animated: true })}
        ListHeaderComponent={
          <Text style={{ color: colors.muted, fontSize: 11, marginBottom: 6 }}>
            Be careful when you chat with strangers. Don't share personal info or move to another chat app. You can report anyone who breaks the rules.
          </Text>
        }
        renderItem={({ item }) => (
          <View style={{ alignSelf: item.fromMe ? "flex-end" : "flex-start", maxWidth: "85%", backgroundColor: item.fromMe ? colors.blue : "#2b2d30", borderRadius: 14, paddingHorizontal: 12, paddingVertical: 7 }}>
            <Text style={{ color: "#fff", fontSize: 14 }}>{item.body}</Text>
          </View>
        )}
      />
      {error ? <Text style={{ color: colors.red, paddingHorizontal: 10, fontSize: 12 }}>{error}</Text> : null}
      <View style={{ flexDirection: "row", gap: 8, padding: 8, alignItems: "center" }}>
        <TextInput
          value={text}
          onChangeText={setText}
          onSubmitEditing={send}
          returnKeyType="send"
          maxLength={500}
          placeholder="Tap here to chat"
          placeholderTextColor={colors.muted}
          style={{ flex: 1, backgroundColor: "#111", color: "#fff", borderRadius: 18, paddingHorizontal: 14, height: 38, paddingVertical: 0 }}
        />
        <Pressable onPress={send} style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: colors.green, alignItems: "center", justifyContent: "center" }}>
          <Ionicons name="send" size={17} color="#fff" />
        </Pressable>
      </View>
    </View>
  );
}
