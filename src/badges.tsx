import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { AppState } from "react-native";
import { api } from "./api";
import { useAuth } from "./auth";

export type Badges = { unreadMessages: number; friendRequests: number; unreadNotifications: number };
const ZERO: Badges = { unreadMessages: 0, friendRequests: 0, unreadNotifications: 0 };
const Ctx = createContext<{ badges: Badges; refresh: () => Promise<void> }>({ badges: ZERO, refresh: async () => {} });

/** Keeps the small blue dots (unread chats, friend requests) fresh while the app is open. */
export function BadgeProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [badges, setBadges] = useState<Badges>(ZERO);
  const uid = user?.id;

  const refresh = useCallback(async () => {
    if (!uid) return;
    try {
      const b = await api<Badges>("/badges");
      setBadges((old) =>
        old.unreadMessages === b.unreadMessages && old.friendRequests === b.friendRequests && old.unreadNotifications === b.unreadNotifications ? old : b,
      );
    } catch {}
  }, [uid]);

  useEffect(() => {
    if (!uid) {
      setBadges(ZERO);
      return;
    }
    refresh();
    const t = setInterval(() => {
      if (AppState.currentState === "active") refresh();
    }, 6000);
    const sub = AppState.addEventListener("change", (s) => s === "active" && refresh());
    return () => {
      clearInterval(t);
      sub.remove();
    };
  }, [uid, refresh]);

  const value = useMemo(() => ({ badges, refresh }), [badges, refresh]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useBadges = () => useContext(Ctx);

/** "100+" style label so the small badges never grow wide. */
export const cap = (n: number) => (n > 99 ? "99+" : String(n));
