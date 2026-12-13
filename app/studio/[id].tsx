import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useRef, useState } from "react";
import { ActivityIndicator, Modal, ScrollView, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { api } from "../../src/api";
import { StudioWorld } from "../../src/avatar";
import { Studio3D, StudioHandle } from "../../src/Studio3D";
import { Pressable } from "../../src/Tap";
import { colors } from "../../src/theme";
import type { StudioGame } from "./index";

export default function StudioEditor() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const editor = useRef<StudioHandle>(null);
  const world = useRef<StudioWorld | null>(null); // latest world sent by the editor page
  const dirty = useRef(false);
  const [game, setGame] = useState<StudioGame | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [settings, setSettings] = useState(false);
  const [title, setTitle] = useState("");
  const [desc, setDesc] = useState("");
  const [size, setSize] = useState(6);
  const [error, setError] = useState<string | null>(null);

  const flash = (t: string) => {
    setStatus(t);
    setTimeout(() => setStatus((s) => (s === t ? null : s)), 2200);
  };

  // the editor page says "ready" -> load the saved world into it
  const onMessage = async (m: string) => {
    if (m === "ready") {
      try {
        const r = await api<{ game: StudioGame; world: StudioWorld }>(`/studio/games/${id}`);
        setGame(r.game);
        setTitle(r.game.title);
        setDesc(r.game.description);
        setSize(r.game.serverSize);
        world.current = r.world;
        editor.current?.loadWorld(r.world);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Couldn't open this game.");
      }
      return;
    }
    if (m.startsWith("{")) {
      try {
        const j = JSON.parse(m) as { world?: StudioWorld };
        if (j.world) {
          world.current = j.world;
          dirty.current = true;
        }
      } catch {}
    }
  };

  const save = async (quiet = false) => {
    if (!world.current) return true;
    setSaving(true);
    try {
      const r = await api<{ game: StudioGame }>(`/studio/games/${id}`, { method: "PUT", body: { world: world.current } });
      setGame(r.game);
      dirty.current = false;
      if (!quiet) flash("Saved");
      return true;
    } catch (e) {
      flash(e instanceof Error ? e.message : "Couldn't save.");
      return false;
    } finally {
      setSaving(false);
    }
  };

  const test = async () => {
    if (await save(true)) router.push(`/play/${id}?test=1` as never);
  };
  const back = async () => {
    if (dirty.current) await save(true);
    router.canGoBack() ? router.back() : router.replace("/studio" as never);
  };

  const saveSettings = async () => {
    setError(null);
    try {
      const r = await api<{ game: StudioGame }>(`/studio/games/${id}`, { method: "PUT", body: { title, description: desc, serverSize: size } });
      setGame(r.game);
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't save.");
      return false;
    }
  };
  const togglePublish = async () => {
    if (!(await save(true)) || !(await saveSettings())) return;
    try {
      const r = await api<{ game: StudioGame }>(`/studio/games/${id}/publish`, { method: "POST", body: { published: !game?.published } });
      setGame(r.game);
      setSettings(false);
      flash(r.game.published ? "Published! Everyone can play it now." : "Unpublished.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't publish.");
    }
  };
  const remove = async () => {
    try {
      await api(`/studio/games/${id}`, { method: "DELETE" });
      setSettings(false);
      router.replace("/studio" as never);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't delete.");
    }
  };

  const btn = (label: string, onPress: () => void, bg = "#393b3d", icon?: keyof typeof Ionicons.glyphMap) => (
    <Pressable onPress={onPress} style={{ backgroundColor: bg, borderRadius: 10, paddingHorizontal: 12, height: 38, flexDirection: "row", alignItems: "center", gap: 5 }}>
      {icon ? <Ionicons name={icon} size={17} color="#fff" /> : null}
      <Text style={{ color: "#fff", fontWeight: "700" }}>{label}</Text>
    </Pressable>
  );

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#1d2024" }} edges={["top", "left", "right"]}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 10, paddingVertical: 8 }}>
        <Pressable onPress={back} hitSlop={10} style={{ padding: 4 }}>
          <Ionicons name="chevron-back" size={26} color="#fff" />
        </Pressable>
        <Text style={{ color: "#fff", fontWeight: "800", fontSize: 17, flex: 1 }} numberOfLines={1}>{game?.title ?? "Studio"}</Text>
        {saving ? <ActivityIndicator color="#fff" /> : null}
        {btn("Test", test, colors.green, "play")}
        {btn("Save", () => save(), "#393b3d")}
        {btn(game?.published ? "Live" : "Publish", () => setSettings(true), colors.blue)}
      </View>
      <View style={{ flex: 1 }}>
        <Studio3D ref={editor} onMessage={onMessage} />
        {status ? (
          <View style={{ position: "absolute", top: 60, alignSelf: "center", backgroundColor: "rgba(0,0,0,0.8)", borderRadius: 18, paddingHorizontal: 16, paddingVertical: 8 }}>
            <Text style={{ color: "#fff", fontWeight: "700" }}>{status}</Text>
          </View>
        ) : null}
        {error && !settings ? <Text style={{ position: "absolute", top: 10, alignSelf: "center", color: colors.red, backgroundColor: "rgba(0,0,0,0.8)", padding: 8, borderRadius: 8 }}>{error}</Text> : null}
      </View>

      <Modal visible={settings} transparent animationType="fade" onRequestClose={() => setSettings(false)}>
        <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.7)", justifyContent: "center", padding: 20 }}>
          <View style={{ backgroundColor: "#2b2d30", borderRadius: 16, padding: 18, maxHeight: "90%" }}>
            <ScrollView keyboardShouldPersistTaps="handled">
              <Text style={{ color: "#fff", fontSize: 19, fontWeight: "800", marginBottom: 12 }}>Game settings</Text>
              <Text style={{ color: colors.muted, marginBottom: 4 }}>Name</Text>
              <TextInput value={title} onChangeText={setTitle} maxLength={40} style={{ backgroundColor: "#111", color: "#fff", borderRadius: 10, paddingHorizontal: 12, height: 44 }} />
              <Text style={{ color: colors.muted, marginTop: 12, marginBottom: 4 }}>Description</Text>
              <TextInput value={desc} onChangeText={setDesc} multiline maxLength={600} style={{ backgroundColor: "#111", color: "#fff", borderRadius: 10, paddingHorizontal: 12, paddingTop: 10, height: 90, textAlignVertical: "top" }} />
              <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 14 }}>
                <Text style={{ color: "#fff", fontWeight: "600" }}>Players per server</Text>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
                  <Pressable onPress={() => setSize((n) => Math.max(1, n - 1))} style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: "#393b3d", alignItems: "center", justifyContent: "center" }}>
                    <Ionicons name="remove" size={20} color="#fff" />
                  </Pressable>
                  <Text style={{ color: "#fff", fontWeight: "800", fontSize: 18, minWidth: 24, textAlign: "center" }}>{size}</Text>
                  <Pressable onPress={() => setSize((n) => Math.min(12, n + 1))} style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: "#393b3d", alignItems: "center", justifyContent: "center" }}>
                    <Ionicons name="add" size={20} color="#fff" />
                  </Pressable>
                </View>
              </View>
              {error ? <Text style={{ color: colors.red, marginTop: 10 }}>{error}</Text> : null}
              <View style={{ gap: 8, marginTop: 16 }}>
                <Pressable onPress={togglePublish} style={{ backgroundColor: game?.published ? "#393b3d" : colors.green, borderRadius: 10, height: 46, alignItems: "center", justifyContent: "center" }}>
                  <Text style={{ color: "#fff", fontWeight: "800", fontSize: 16 }}>{game?.published ? "Unpublish" : "Publish for everyone"}</Text>
                </Pressable>
                <Pressable onPress={async () => (await saveSettings()) && setSettings(false)} style={{ backgroundColor: colors.blue, borderRadius: 10, height: 44, alignItems: "center", justifyContent: "center" }}>
                  <Text style={{ color: "#fff", fontWeight: "700" }}>Save settings</Text>
                </Pressable>
                <Pressable onPress={remove} style={{ height: 40, alignItems: "center", justifyContent: "center" }}>
                  <Text style={{ color: colors.red, fontWeight: "700" }}>Delete this game</Text>
                </Pressable>
                <Pressable onPress={() => setSettings(false)} style={{ height: 36, alignItems: "center", justifyContent: "center" }}>
                  <Text style={{ color: colors.muted, fontWeight: "600" }}>Close</Text>
                </Pressable>
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}
