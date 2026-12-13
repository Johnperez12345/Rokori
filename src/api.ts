import { Platform } from "react-native";

// Web: same origin (Netlify). Native: set EXPO_PUBLIC_API_URL=https://your-site.netlify.app
const BASE = process.env.EXPO_PUBLIC_API_URL ?? (Platform.OS === "web" ? "" : "");

let token: string | null = null;
export const setToken = (t: string | null) => {
  token = t;
};

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export async function api<T>(path: string, opts: { method?: string; body?: unknown } = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${BASE}/api${path}`, {
      method: opts.method ?? "GET",
      headers: {
        "content-type": "application/json",
        ...(token ? { authorization: `Bearer ${token}` } : {}),
      },
      body: opts.body ? JSON.stringify(opts.body) : undefined,
    });
  } catch {
    throw new ApiError(0, "Can't reach the server. Check your connection and EXPO_PUBLIC_API_URL.");
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, (data as { error?: string }).error ?? "Something went wrong. Please try again.");
  return data as T;
}

export type Me = {
  id: number;
  username: string;
  avatarUrl: string | null;
  age: number;
  chatEnabled: boolean;
  coins: number;
  verified?: boolean;
};
export type Friend = {
  id: number;
  username: string;
  avatarUrl: string | null;
  isOnline: boolean;
  currentGame: { id: number; title: string; serverId?: string | null } | null;
};
export type Game = {
  id: number;
  title: string;
  thumbnailUrl: string;
  rating: number;
  playing: number;
};
export type HomeData = {
  friends: Friend[];
  featured: Game | null;
  games: Game[];
  unreadNotifications: number;
  coins: number;
};
