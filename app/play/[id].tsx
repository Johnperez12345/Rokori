import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { api, ApiError } from "../../src/api";
import { AvatarColors, ChatLine, Game3DHandle, loadColors, RemotePlayer } from "../../src/avatar";
import { useAuth } from "../../src/auth";
import { Game3D } from "../../src/Game3D";
import { colors as theme } from "../../src/theme";

type Room = { id: string; count: number; max: number };
type PlayRes = { game: { title: string }; server: Room };
type SyncRes = { players: RemotePlayer[]; chat: ChatLine[]; seq: number; count: number; max: number };

const SYNC_MS = 350;
// "full" / "gone" mean the server we asked for can't be joined: tell the player instead of dropping them in a different one.
const refused = (e: unknown) => e instanceof ApiError && (e.status === 404 || e.status === 409);

export default function Play() {
  // server = a specific server (Servers list / friend's server), friend = "put me wherever this friend is"
  const { id, server, friend } = useLocalSearchParams<{ id: string; server?: string; friend?: string }>();
  const router = useRouter();
  const { user } = useAuth();
  const insets = useSafeAreaInsets();
  const world = useRef<Game3DHandle>(null);
  const [colors, setColors] = useState<AvatarColors | null>(null);
  const [title, setTitle] = useState("");
  const [room, setRoom] = useState<Room | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  const [ready, setReady] = useState(false);
  const leave = () => (router.canGoBack() ? router.back() : router.replace("/"));

  // what the 3D page last told us (position, chat lines waiting to be sent)
  const mine = useRef<unknown>(null);
  const say = useRef<string[]>([]);
  const since = useRef(0);

  useEffect(() => {
    let dead = false;
    const join = api<PlayRes>(`/games/${id}/play`, { method: "POST", body: { serverId: server, friendId: friend ? Number(friend) : undefined } }).then(
      (r): PlayRes | Error => r,
      (e: unknown): Error => (e instanceof Error ? e : new Error(String(e))),
    );
    Promise.all([loadColors(), join]).then(([c, r]) => {
      if (dead) return;
      if (refused(r)) return setProblem((r as Error).message);
      if (!(r instanceof Error)) {
        setTitle(r.game.title);
        setRoom(r.server);
      }
      setColors(c); // if the join failed for another reason (offline...), the world still opens, just alone
    });
    return () => {
      dead = true;
    };
  }, [id, server, friend]);

  // While we're in a server: send my position + chat ~3 times a second, draw everyone else.
  useEffect(() => {
    if (!room) return;
    let stop = false;
    let busy = false;
    const tick = async () => {
      if (busy || stop) return;
      busy = true;
      try {
        const r = await api<SyncRes>(`/servers/${room.id}/sync`, {
          method: "POST",
          body: { s: mine.current, say: say.current.splice(0), since: since.current },
        });
        if (stop) return;
        since.current = r.seq;
        world.current?.setPlayers(r.players);
        if (r.chat.length) world.current?.addChat(r.chat);
      } catch (e) {
        // dropped from the server (lost connection for a while): try to get back in the same one
        if (!stop && e instanceof ApiError && e.status === 404) {
          try {
            await api(`/games/${id}/play`, { method: "POST", body: { serverId: room.id, rejoin: true } });
          } catch (e2) {
            if (!stop && refused(e2)) setProblem("You were disconnected from the server.");
          }
        }
      } finally {
        busy = false;
      }
    };
    tick();
    const t = setInterval(tick, SYNC_MS);
    return () => {
      stop = true;
      clearInterval(t);
      api("/servers/leave", { method: "POST", body: { serverId: room.id } }).catch(() => {});
    };
  }, [room, id]);

  const onMessage = (m: string) => {
    if (m.startsWith("{")) {
      try {
        const j = JSON.parse(m) as { pos?: unknown; say?: string };
        if (j.pos) mine.current = j.pos;
        if (typeof j.say === "string") say.current.push(j.say);
      } catch {}
      return;
    }
    if (m === "leave") leave();
    else if (m === "ready") setReady(true);
    else if (["nav:/chat", "nav:/rokur", "nav:/avatar"].includes(m)) router.replace(m.slice(4) as never);
  };

  if (problem) {
    return (
      <View style={{ flex: 1, backgroundColor: theme.bg, alignItems: "center", justifyContent: "center", padding: 28, gap: 18 }}>
        <Ionicons name="alert-circle-outline" size={48} color="#fff" />
        <Text style={{ color: "#fff", fontSize: 18, fontWeight: "700", textAlign: "center" }}>{problem}</Text>
        <Pressable onPress={leave} style={{ backgroundColor: theme.blue, borderRadius: 10, paddingHorizontal: 28, height: 46, alignItems: "center", justifyContent: "center" }}>
          <Text style={{ color: "#fff", fontWeight: "700", fontSize: 16 }}>Back</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: "#000" }}>
      {colors ? <Game3D ref={world} mode="play" colors={colors} name={user?.username ?? "Player"} title={title} chat={user?.chatEnabled !== false} verified={user?.verified} onMessage={onMessage} /> : <ActivityIndicator color="#fff" style={{ marginTop: 80 }} />}
      {ready ? null : (
      <Pressable
        onPress={leave}
        style={{ position: "absolute", top: insets.top + 8, right: 12, width: 44, height: 44, borderRadius: 22, backgroundColor: "rgba(0,0,0,0.55)", alignItems: "center", justifyContent: "center" }}
      >
        <Ionicons name="close" size={26} color="#fff" />
      </Pressable>
      )}
    </View>
  );
}
