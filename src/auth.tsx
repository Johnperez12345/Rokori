import AsyncStorage from "@react-native-async-storage/async-storage";
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { api, Me, setToken } from "./api";

const KEY = "session_token";
type AuthResponse = { token: string; user: Me };
type Ctx = {
  user: Me | null;
  loading: boolean;
  login: (username: string, password: string) => Promise<void>;
  signup: (username: string, password: string, birthdate: string) => Promise<void>;
  refresh: () => Promise<void>;
  logout: () => Promise<void>;
};

const AuthContext = createContext<Ctx | null>(null);
export const useAuth = () => {
  const c = useContext(AuthContext);
  if (!c) throw new Error("useAuth must be used inside AuthProvider");
  return c;
};

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<Me | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const t = await AsyncStorage.getItem(KEY);
        if (t) {
          setToken(t);
          const r = await api<{ user: Me }>("/auth/me");
          setUser(r.user);
        }
      } catch {
        setToken(null);
        await AsyncStorage.removeItem(KEY).catch(() => {});
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const accept = useCallback(async (r: AuthResponse) => {
    setToken(r.token);
    await AsyncStorage.setItem(KEY, r.token);
    setUser(r.user);
  }, []);

  const value = useMemo<Ctx>(
    () => ({
      user,
      loading,
      login: async (username, password) => accept(await api<AuthResponse>("/auth/login", { method: "POST", body: { username, password } })),
      signup: async (username, password, birthdate) =>
        accept(await api<AuthResponse>("/auth/signup", { method: "POST", body: { username, password, birthdate } })),
      refresh: async () => setUser((await api<{ user: Me }>("/auth/me")).user),
      logout: async () => {
        try {
          await api("/auth/logout", { method: "POST" });
        } catch {}
        setToken(null);
        await AsyncStorage.removeItem(KEY).catch(() => {});
        setUser(null);
      },
    }),
    [user, loading, accept],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
