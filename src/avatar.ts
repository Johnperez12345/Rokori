import AsyncStorage from "@react-native-async-storage/async-storage";

export type AvatarColors = { skin: string; shirt: string; pants: string; items?: string; gender?: string };
export const DEFAULT_COLORS: AvatarColors = { skin: "#f5cd9a", shirt: "#335FFF", pants: "#2b2d33" };
export const SKINS = ["#f5cd9a", "#e0ac69", "#c68642", "#8d5524", "#ffdbac", "#9bb7ff"];
export const SHIRTS = ["#335FFF", "#e6563c", "#2dbe6c", "#b23ce6", "#e6c63c", "#ffffff", "#111111", "#ff7ab8"];
export const PANTS = ["#2b2d33", "#1c3d7a", "#444444", "#7a4a2b", "#2e8b3d", "#ffffff", "#8a1c1c", "#6a3fb5"];

const KEY = "avatar_colors";
export async function loadColors(): Promise<AvatarColors> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    return raw ? { ...DEFAULT_COLORS, ...JSON.parse(raw), shirt: DEFAULT_COLORS.shirt, pants: DEFAULT_COLORS.pants } : DEFAULT_COLORS;
  } catch {
    return DEFAULT_COLORS;
  }
}
export const saveColors = (c: AvatarColors) => AsyncStorage.setItem(KEY, JSON.stringify(c)).catch(() => {});

export const API_BASE = process.env.EXPO_PUBLIC_API_URL ?? "";
export function worldUrl(mode: "play" | "preview", c: AvatarColors, name: string, title = "", chat = true, verified = false, custom = false) {
  const qs = new URLSearchParams({ mode, custom: custom ? "1" : "0", name, title, verified: verified ? "1" : "0", chat: chat ? "1" : "0", items: c.items ?? "", gender: c.gender ?? "m", skin: c.skin, shirt: c.shirt, pants: c.pants });
  return `${API_BASE}/game3d.html?${qs.toString()}`;
}

export type Game3DProps = { mode: "play" | "preview"; colors: AvatarColors; name: string; title?: string; chat?: boolean; verified?: boolean; /** a game made in Studio: its world is sent with setWorld() */ custom?: boolean; onMessage?: (m: string) => void };

/** Another player in the same server, as sent by /servers/:id/sync. */
export type RemotePlayer = {
  id: number;
  name: string;
  verified: boolean;
  look: { skin: string; shirt: string; pants: string; items: string; gender: string };
  s: { x: number; y: number; z: number; r: number; e: string; w: 0 | 1; a: 0 | 1 };
};
export type ChatLine = { seq: number; userId: number; name: string; text: string };
export type Game3DHandle = {
  setColors: (c: AvatarColors) => void;
  setPlayers: (players: RemotePlayer[]) => void;
  addChat: (lines: ChatLine[]) => void;
  /** opens the "Here" chat panel inside the 3D page */
  showChat: () => void;
  /** sends a Studio world (parts) to the 3D page */
  setWorld: (world: unknown) => void;
};

/** A world made in Rokori Studio. */
export type StudioScript = { n: string; code: string; on: boolean };
export type StudioPart = {
  t: string; x: number; y: number; z: number; w: number; h: number; d: number; c: string;
  /** v2 (Roblox-style properties): name, rotation Y (deg), material, transparency, CanCollide, CanTouch, bounce power, coin value, scripts in this part */
  n?: string; r?: number; m?: string; a?: number; cc?: boolean; ct?: boolean; bp?: number; cv?: number; s?: StudioScript[];
};
export type StudioEnv = { sky: string; br: number; fog: number; gr: number; ws: number; jp: number };
/** v2 adds env (Lighting / StarterPlayer / Workspace gravity) and global scripts; `debug` is only set by the app when testing, so script errors show on screen. */
export type StudioWorld = { v: number; parts: StudioPart[]; env?: Partial<StudioEnv>; scripts?: StudioScript[]; debug?: boolean };
