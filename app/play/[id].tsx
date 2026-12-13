import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import * as Linking from "expo-linking";
import React, { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Animated, Platform, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { api, ApiError } from "../../src/api";
import { AvatarColors, ChatLine, Game3DHandle, loadColors, RemotePlayer, StudioWorld } from "../../src/avatar";
import { useAuth } from "../../src/auth";
import { APK_URL, appLink } from "../../src/config";
import { Game3D } from "../../src/Game3D";
import { GameChat } from "../../src/GameChat";
import { lockLandscape, lockPortrait } from "../../src/orientation";
import { Pressable } from "../../src/Tap";
import { colors as theme } from "../../src/theme";

type Room = { id: string; count: number; max: number };
type PlayRes = { game: { title: string }; server: Room; world?: StudioWorld | null };
type SyncRes = { players: RemotePlayer[]; chat: ChatLine[]; seq: number; count: number; max: number };
type Problem = { kind: "full" | "gone"; message: string };

const SYNC_MS = 350;
const WAIT_RETRY_MS = 3000;

export default function Play() {
  // server = a specific server (Servers list / friend's server), friend = "put me wherever this friend is"
  const { id, server, friend, test } = useLocalSearchParams<{ id: string; server?: string; friend?: string; test?: string }>();
  const router = useRouter();
  const { user } = useAuth();
  const insets = useSafeAreaInsets();
  const world = useRef<Game3DHandle>(null);
  const [colors, setColors] = useState<AvatarColors | null>(null);
  const [title, setTitle] = useState("");
  const [room, setRoom] = useState<Room | null>(null);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [waiting, setWaiting] = useState(false); // "Wait to join": keep retrying a full server until a spot opens
  const [attempt, setAttempt] = useState(0);
  const [friendsChat, setFriendsChat] = useState(false);
  const [worldData, setWorldData] = useState<StudioWorld | null>(null); // a game made in Studio
  const worldRef = useRef<StudioWorld | null>(null);
  const [ready, setReady] = useState(false);
  const leave = () => (router.canGoBack() ? router.back() : router.replace("/"));

  // what the 3D page last told us (position, chat lines waiting to be sent)
  const mine = useRef<unknown>(null);
  const say = useRef<string[]>([]);
  const since = useRef(0);

  // In a game the phone turns sideways by itself; back in the menus it goes upright again.
  useEffect(() => {
    if (Platform.OS === "web") return;
    lockLandscape();
    return () => {
      lockPortrait();
    };
  }, []);

  useEffect(() => {
    if (Platform.OS === "web") return; // the browser can't run the game: it shows the install screen instead
    let dead = false;
    if (test) {
      // testing your own Studio game: just you, no server
      Promise.all([loadColors(), api<{ game: { title: string }; world: StudioWorld }>(`/studio/games/${id}`)]).then(
        ([c, r]) => {
          if (dead) return;
          worldRef.current = r.world;
          setWorldData(r.world);
          setTitle(`${r.game.title} (test)`);
          setColors(c);
        },
        (e: unknown) => !dead && setProblem({ kind: "gone", message: e instanceof Error ? e.message : "Couldn't open this game." }),
      );
      return () => {
        dead = true;
      };
    }
    const join = api<PlayRes>(`/games/${id}/play`, { method: "POST", body: { serverId: server, friendId: friend ? Number(friend) : undefined } }).then(
      (r): PlayRes | Error => r,
      (e: unknown): Error => (e instanceof Error ? e : new Error(String(e))),
    );
    Promise.all([loadColors(), join]).then(([c, r]) => {
      if (dead) return;
      if (r instanceof ApiError && (r.status === 409 || r.status === 404)) {
        setProblem(r.status === 409 ? { kind: "full", message: "This server is full. Wait for a spot to open, or join another server." } : { kind: "gone", message: r.message });
        return;
      }
      setProblem(null);
      setWaiting(false);
      if (!(r instanceof Error)) {
        setTitle(r.game.title);
        worldRef.current = r.world ?? null;
        setWorldData(r.world ?? null);
        setRoom(r.server);
      }
      setColors(c); // if the join failed for another reason (offline...), the world still opens, just alone
    });
    return () => {
      dead = true;
    };
  }, [id, server, friend, attempt, test]);

  // "Wait to join": try again every few seconds until the server has a free spot.
  useEffect(() => {
    if (!waiting || problem?.kind !== "full") return;
    const t = setTimeout(() => setAttempt((n) => n + 1), WAIT_RETRY_MS);
    return () => clearTimeout(t);
  }, [waiting, problem, attempt]);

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
            if (!stop && e2 instanceof ApiError && (e2.status === 404 || e2.status === 409)) setProblem({ kind: "gone", message: "You were disconnected from the server." });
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
    else if (m === "ready") {
      setReady(true);
      if (worldRef.current) world.current?.setWorld({ ...worldRef.current, debug: !!test }); // Studio games: build the world now that the page is up (script errors only show while testing)
    }
    else if (m === "nav:/chat") setFriendsChat(true); // friends chat opens over the game, you stay in the server
    else if (["nav:/rokur", "nav:/avatar"].includes(m)) router.replace(m.slice(4) as never);
  };

  // ---- browser: the game only runs in the app (like Roblox asking you to install it) ----
  if (Platform.OS === "web") return <InstallScreen id={String(id)} server={server} onBack={leave} />;

  // ---- server full / gone ----
  if (problem) {
    const full = problem.kind === "full";
    return (
      <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.9)", alignItems: "center", justifyContent: "center", padding: 24 }}>
        <PopIn>
          <View style={{ width: 340, maxWidth: "100%", backgroundColor: "#2b2d30", borderRadius: 16, padding: 22, alignItems: "center", gap: 12 }}>
            <Ionicons name={full ? "people-circle-outline" : "alert-circle-outline"} size={52} color="#fff" />
            <Text style={{ color: "#fff", fontSize: 20, fontWeight: "800", textAlign: "center" }}>{full ? "Server is full" : "Can't join"}</Text>
            <Text style={{ color: "#c9cbd1", fontSize: 15, textAlign: "center" }}>{problem.message}</Text>
            {waiting ? (
              <View style={{ flexDirection: "row", alignItems: "center", gap: 10, marginTop: 4 }}>
                <ActivityIndicator color="#fff" />
                <Text style={{ color: "#fff", fontWeight: "600" }}>Waiting for a spot...</Text>
              </View>
            ) : null}
            <View style={{ width: "100%", gap: 8, marginTop: 6 }}>
              {full ? (
                <Pressable onPress={() => setWaiting((w) => !w)} style={{ backgroundColor: waiting ? "#393b3d" : theme.blue, borderRadius: 10, height: 46, alignItems: "center", justifyContent: "center" }}>
                  <Text style={{ color: "#fff", fontWeight: "700", fontSize: 16 }}>{waiting ? "Stop waiting" : "Wait to join"}</Text>
                </Pressable>
              ) : null}
              {full || problem.kind === "gone" ? (
                <Pressable onPress={() => router.replace(`/play/${id}` as never)} style={{ backgroundColor: "#393b3d", borderRadius: 10, height: 46, alignItems: "center", justifyContent: "center" }}>
                  <Text style={{ color: "#fff", fontWeight: "700", fontSize: 16 }}>Join another server</Text>
                </Pressable>
              ) : null}
              <Pressable onPress={leave} style={{ backgroundColor: "#393b3d", borderRadius: 10, height: 46, alignItems: "center", justifyContent: "center" }}>
                <Text style={{ color: "#fff", fontWeight: "700", fontSize: 16 }}>{full ? "Cancel" : "Back"}</Text>
              </Pressable>
            </View>
          </View>
        </PopIn>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: "#000" }}>
      {colors ? (
        <Game3D ref={world} mode="play" colors={colors} name={user?.username ?? "Player"} title={title} chat={user?.chatEnabled !== false} verified={user?.verified} custom={!!worldData} onMessage={onMessage} />
      ) : (
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: 12 }}>
          <ActivityIndicator color="#fff" size="large" />
          <Text style={{ color: "#fff", fontWeight: "600" }}>Joining...</Text>
        </View>
      )}
      {friendsChat ? (
        <GameChat
          enabled={user?.chatEnabled !== false}
          onClose={() => setFriendsChat(false)}
          onHere={() => {
            setFriendsChat(false);
            world.current?.showChat();
          }}
        />
      ) : null}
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

/** Small pop-in animation for dialogs. */
function PopIn({ children }: { children: React.ReactNode }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.spring(v, { toValue: 1, speed: 18, bounciness: 8, useNativeDriver: Platform.OS !== "web" }).start();
  }, [v]);
  return <Animated.View style={{ opacity: v, transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.85, 1] }) }] }}>{children}</Animated.View>;
}

/** Browser: games can't be played here, ask to install the app (like Roblox). */
function InstallScreen({ id, server, onBack }: { id: string; server?: string; onBack: () => void }) {
  const open = () => Linking.openURL(appLink(`play/${id}${server ? `?server=${server}` : ""}`)).catch(() => {});
  return (
    <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.88)", alignItems: "center", justifyContent: "center", padding: 24 }}>
      <PopIn>
        <View style={{ width: 340, maxWidth: "100%", backgroundColor: "#2b2d30", borderRadius: 16, padding: 24, alignItems: "center", gap: 12 }}>
          <Ionicons name="download-outline" size={54} color="#fff" />
          <Text style={{ color: "#fff", fontSize: 21, fontWeight: "800", textAlign: "center" }}>Install Rokori to play</Text>
          <Text style={{ color: "#c9cbd1", fontSize: 15, textAlign: "center" }}>Games can't be played in the browser. Get the free Rokori app to jump in with your friends.</Text>
          <View style={{ width: "100%", gap: 8, marginTop: 8 }}>
            <Pressable onPress={() => Linking.openURL(APK_URL)} style={{ backgroundColor: theme.blue, borderRadius: 10, height: 48, alignItems: "center", justifyContent: "center" }}>
              <Text style={{ color: "#fff", fontWeight: "700", fontSize: 16 }}>Download Rokori</Text>
            </Pressable>
            <Pressable onPress={open} style={{ backgroundColor: "#393b3d", borderRadius: 10, height: 46, alignItems: "center", justifyContent: "center" }}>
              <Text style={{ color: "#fff", fontWeight: "700", fontSize: 16 }}>Already installed? Open the app</Text>
            </Pressable>
            <Pressable onPress={onBack} style={{ height: 40, alignItems: "center", justifyContent: "center" }}>
              <Text style={{ color: "#9A9CA3", fontWeight: "600" }}>Not now</Text>
            </Pressable>
          </View>
        </View>
      </PopIn>
    </View>
  );
}
