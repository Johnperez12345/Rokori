import { and, desc, eq, gt, ilike, inArray, or, sql, asc, ne } from "drizzle-orm";
import { db, users, sessions, games, friendships, notifications, messages, ratings } from "../../db/index.js";
import {
  ageFrom,
  hashPassword,
  hashToken,
  internalEmailFor,
  newToken,
  validatePassword,
  validateUsername,
  verifyPassword,
} from "../lib/auth.js";
import { join as joinServer, leave as leaveServer, listRooms, playersIn, presenceOf, ServerError, sync as syncServer, type Look } from "../lib/servers.js";

type User = typeof users.$inferSelect;
type Game = typeof games.$inferSelect;

const SESSION_DAYS = 60;
const LOGIN_ERROR = "Incorrect username or password. Please try again.";
const TAKEN = "This username is already in use. Please try another.";

class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

const json = (data: unknown, status = 200) =>
  Response.json(data, { status, headers: { "cache-control": "no-store" } });

const ratingOf = (g: Pick<Game, "likes" | "dislikes">) => {
  const total = g.likes + g.dislikes;
  return total === 0 ? 100 : Math.round((g.likes / total) * 100);
};

const gameDto = (g: Game) => ({
  id: g.id,
  title: g.title,
  creator: g.creator,
  genre: g.genre,
  description: g.description,
  thumbnailUrl: g.thumbnailUrl,
  rating: ratingOf(g),
  likes: g.likes,
  dislikes: g.dislikes,
  // people actually in a live server right now (plus the stored demo count)
  playing: g.playing + playersIn(g.id),
  visits: g.visits,
  isFeatured: g.isFeatured,
  serverSize: g.serverSize,
});

const isVerified = (u: User) =>
  (process.env.VERIFIED_USERS ?? "").toLowerCase().split(",").map((x) => x.trim()).includes(u.usernameLower);

const meDto = (u: User) => ({
  verified: isVerified(u),
  id: u.id,
  username: u.username,
  avatarUrl: u.avatarUrl,
  birthdate: u.birthdate,
  age: ageFrom(u.birthdate),
  chatEnabled: u.chatEnabled,
  coins: u.coins,
  createdAt: u.createdAt,
});

async function userDtos(list: User[]) {
  // Where a real player is playing comes from the live servers, so it is gone the moment they leave.
  const live = new Map(list.map((u) => [u.id, presenceOf(u.id)] as const));
  const gameOf = (u: User) => live.get(u.id)?.gameId ?? (u.isSeed && u.isOnline ? u.currentGameId : null);
  const gameIds = [...new Set(list.map(gameOf).filter((x): x is number => !!x))];
  const gameRows = gameIds.length ? await db.select().from(games).where(inArray(games.id, gameIds)) : [];
  const byId = new Map(gameRows.map((g) => [g.id, g]));
  return list.map((u) => {
    const gid = gameOf(u);
    const g = gid ? byId.get(gid) : undefined;
    return {
      id: u.id,
      verified: isVerified(u),
      username: u.username,
      avatarUrl: u.avatarUrl,
      isOnline: u.isOnline || !!live.get(u.id),
      currentGame: g ? { id: g.id, title: g.title, serverId: live.get(u.id)?.serverId ?? null } : null,
    };
  });
}

const DEFAULT_SKIN = "#f5cd9a";
/** How other players see this user's avatar inside a game. */
function lookOf(u: User): Look {
  let a: Record<string, unknown> = {};
  try {
    a = u.avatar ? JSON.parse(u.avatar) : {};
  } catch {}
  return {
    skin: /^#[0-9a-f]{3,6}$/i.test(String(a.skin)) ? String(a.skin) : DEFAULT_SKIN,
    shirt: "#335FFF",
    pants: "#2b2d33",
    items: String(a.items ?? "").replace(/[^a-z,]/g, ""),
    gender: a.gender === "f" ? "f" : "m",
  };
}

const avatarFor = (_username: string) =>
  "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIxNTAiIGhlaWdodD0iMTUwIj48cmVjdCB3aWR0aD0iMTUwIiBoZWlnaHQ9IjE1MCIgZmlsbD0iIzM5M2IzZCIvPjxyZWN0IHg9IjMwIiB5PSIxMDAiIHdpZHRoPSI5MCIgaGVpZ2h0PSI1MCIgZmlsbD0iIzMzNUZGRiIvPjxyZWN0IHg9IjQyIiB5PSIzMiIgd2lkdGg9IjY2IiBoZWlnaHQ9IjY4IiByeD0iMTAiIGZpbGw9IiNmNWNkOWEiLz48cGF0aCBkPSJNNTggNTV2MTJNOTIgNTV2MTJNNTYgNzhxMTkgMTYgMzggMCIgc3Ryb2tlPSIjMTExIiBzdHJva2Utd2lkdGg9IjYiIGZpbGw9Im5vbmUiLz48L3N2Zz4=";

async function createSession(userId: number) {
  const token = newToken();
  await db.insert(sessions).values({
    tokenHash: hashToken(token),
    userId,
    expiresAt: new Date(Date.now() + SESSION_DAYS * 86400_000),
  });
  return token;
}

async function currentUser(req: Request): Promise<User | null> {
  const header = req.headers.get("authorization") || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  if (!token) return null;
  const rows = await db
    .select({ user: users })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .where(and(eq(sessions.tokenHash, hashToken(token)), gt(sessions.expiresAt, new Date())))
    .limit(1);
  return rows[0]?.user ?? null;
}

async function requireUser(req: Request) {
  const u = await currentUser(req);
  if (!u) throw new HttpError(401, "Please log in again.");
  return u;
}

async function findByUsername(username: string) {
  const [u] = await db.select().from(users).where(eq(users.usernameLower, username.toLowerCase())).limit(1);
  return u ?? null;
}

async function friendIds(userId: number) {
  const rows = await db
    .select()
    .from(friendships)
    .where(
      and(
        eq(friendships.status, "accepted"),
        or(eq(friendships.requesterId, userId), eq(friendships.addresseeId, userId)),
      ),
    );
  return rows.map((r) => (r.requesterId === userId ? r.addresseeId : r.requesterId));
}

/** Gives a brand-new account a lived-in starting state: friends, a request, notifications and chats. */
async function onboard(user: User) {
  const seedNames = [
    "pixelpanda_7", "novastrike", "kiwi_kat", "zerogravity", "blazerunner",
    "starling99", "echo_wolf", "lunabyte", "mochi_bun", "turbotaco",
  ];
  const seeds = await db.select().from(users).where(inArray(users.usernameLower, [...seedNames, "frosty_fox"]));
  const byName = new Map(seeds.map((s) => [s.usernameLower, s]));
  const friends = seedNames.map((n) => byName.get(n)).filter((x): x is User => !!x);
  const frosty = byName.get("frosty_fox");
  if (friends.length) {
    await db.insert(friendships).values(
      friends.map((f) => ({ requesterId: f.id, addresseeId: user.id, status: "accepted" })),
    );
  }
  if (frosty) {
    await db.insert(friendships).values({ requesterId: frosty.id, addresseeId: user.id, status: "pending" });
  }
  const [featured] = await db.select().from(games).where(eq(games.isFeatured, true)).limit(1);
  const starling = byName.get("starling99");
  const ago = (min: number) => new Date(Date.now() - min * 60_000);
  const notes: (typeof notifications.$inferInsert)[] = [
    { userId: user.id, type: "welcome", title: "Welcome to Rokori!", body: "Your account is ready. Explore games, add friends and customize your avatar.", createdAt: ago(1) },
    { userId: user.id, type: "coins", title: "You received 80 Rokur", body: "A welcome gift to spend in the Avatar Shop.", createdAt: ago(2) },
  ];
  if (frosty) notes.push({ userId: user.id, type: "friend_request", title: "New friend request", body: "Frosty_Fox sent you a friend request.", actorId: frosty.id, createdAt: ago(5) });
  if (starling && featured) notes.push({ userId: user.id, type: "game_invite", title: "Game invite", body: `Starling99 invited you to play ${featured.title}.`, actorId: starling.id, gameId: featured.id, createdAt: ago(12) });
  await db.insert(notifications).values(notes);

  if (user.chatEnabled) {
    const intro: [string, string, number][] = [
      ["pixelpanda_7", "yo welcome!! wanna join my house in Block City?", 3],
      ["novastrike", "gg on that obby earlier", 25],
      ["kiwi_kat", "i just hatched a legendary pet 🐾", 90],
    ];
    const rows = intro
      .map(([n, body, min]) => ({ f: byName.get(n), body, min }))
      .filter((r) => r.f)
      .map((r) => ({ senderId: r.f!.id, recipientId: user.id, body: r.body, createdAt: ago(r.min) }));
    if (rows.length) await db.insert(messages).values(rows);
  }
}

const CANNED = [
  "haha nice 😄",
  "wanna play later?",
  "omg same",
  "brb getting snacks",
  "join me in Frostline, we need one more!",
  "lol yes",
  "that's so cool",
];

// ---------------------------------------------------------------- routes

type Handler = (req: Request, params: Record<string, string>, url: URL) => Promise<Response>;
const routes: { method: string; pattern: URLPattern; handler: Handler }[] = [];
const route = (method: string, path: string, handler: Handler) =>
  routes.push({ method, pattern: new URLPattern({ pathname: `/api${path}` }), handler });

const body = async (req: Request) => {
  try {
    return (await req.json()) as Record<string, any>;
  } catch {
    return {};
  }
};

route("GET", "/auth/username-available", async (_req, _p, url) => {
  const username = (url.searchParams.get("username") || "").trim();
  const invalid = validateUsername(username);
  if (invalid) return json({ available: false, reason: invalid });
  const existing = await findByUsername(username);
  return json({ available: !existing, reason: existing ? TAKEN : null });
});

route("POST", "/auth/signup", async (req) => {
  const b = await body(req);
  const username = String(b.username || "").trim();
  const password = String(b.password || "");
  const birthdate = String(b.birthdate || "");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(birthdate) || Number.isNaN(Date.parse(birthdate)))
    throw new HttpError(400, "Please enter your birthday.");
  const age = ageFrom(birthdate);
  if (age < 0 || age > 120) throw new HttpError(400, "Please enter a valid birthday.");
  const uErr = validateUsername(username);
  if (uErr) throw new HttpError(400, uErr);
  const pErr = validatePassword(password, username);
  if (pErr) throw new HttpError(400, pErr);
  if (await findByUsername(username)) throw new HttpError(409, TAKEN);

  let user: User;
  try {
    [user] = await db
      .insert(users)
      .values({
        username,
        usernameLower: username.toLowerCase(),
        internalEmail: internalEmailFor(username),
        passwordHash: await hashPassword(password),
        birthdate,
        chatEnabled: age >= 13,
        avatarUrl: avatarFor(username),
        isOnline: true,
        coins: 80,
      })
      .returning();
  } catch {
    throw new HttpError(409, TAKEN);
  }
  await onboard(user);
  const token = await createSession(user.id);
  return json({ token, user: meDto(user) }, 201);
});

route("POST", "/auth/login", async (req) => {
  const b = await body(req);
  const username = String(b.username || "").trim();
  const password = String(b.password || "");
  const user = username ? await findByUsername(username) : null;
  if (!user || user.isSeed || !(await verifyPassword(password, user.passwordHash)))
    throw new HttpError(401, LOGIN_ERROR);
  await db.update(users).set({ isOnline: true }).where(eq(users.id, user.id));
  const token = await createSession(user.id);
  return json({ token, user: meDto(user) });
});

route("POST", "/auth/logout", async (req) => {
  const header = req.headers.get("authorization") || "";
  if (header.startsWith("Bearer ")) {
    const tokenHash = hashToken(header.slice(7));
    const [s] = await db.delete(sessions).where(eq(sessions.tokenHash, tokenHash)).returning();
    if (s) {
      leaveServer(s.userId);
      await db.update(users).set({ isOnline: false, currentGameId: null }).where(eq(users.id, s.userId));
    }
  }
  return json({ ok: true });
});

route("GET", "/auth/me", async (req) => json({ user: meDto(await requireUser(req)) }));

route("POST", "/account/password", async (req) => {
  const me = await requireUser(req);
  const b = await body(req);
  if (!(await verifyPassword(String(b.currentPassword || ""), me.passwordHash)))
    throw new HttpError(400, "Your current password is incorrect.");
  const next = String(b.newPassword || "");
  const err = validatePassword(next, me.username);
  if (err) throw new HttpError(400, err);
  await db.update(users).set({ passwordHash: await hashPassword(next) }).where(eq(users.id, me.id));
  return json({ ok: true });
});

route("GET", "/home", async (req) => {
  const me = await requireUser(req);
  const ids = await friendIds(me.id);
  const friendRows = ids.length ? await db.select().from(users).where(inArray(users.id, ids)) : [];
  friendRows.sort((a, b) => Number(b.isOnline) - Number(a.isOnline) || a.username.localeCompare(b.username));
  const all = await db.select().from(games).where(eq(games.published, true)).orderBy(desc(games.trendScore));
  const featured = all.find((g) => g.isFeatured) ?? all[0];
  const [{ count }] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(notifications)
    .where(and(eq(notifications.userId, me.id), eq(notifications.isRead, false)));
  return json({
    friends: await userDtos(friendRows),
    featured: featured ? gameDto(featured) : null,
    games: all.filter((g) => g.id !== featured?.id).map(gameDto),
    unreadNotifications: count,
    coins: me.coins,
  });
});

route("GET", "/charts", async (req) => {
  await requireUser(req);
  const all = (await db.select().from(games).where(eq(games.published, true))).map(gameDto);
  const by = (fn: (g: ReturnType<typeof gameDto>) => number) => [...all].sort((a, b) => fn(b) - fn(a)).slice(0, 10);
  const trendMap = new Map((await db.select({ id: games.id, t: games.trendScore }).from(games).where(eq(games.published, true))).map((r) => [r.id, r.t]));
  return json({
    trending: by((g) => trendMap.get(g.id) ?? 0),
    topRated: by((g) => g.rating * 1000 + g.likes / 1000),
    mostPlayed: by((g) => g.playing),
  });
});

route("GET", "/games", async (req, _p, url) => {
  await requireUser(req);
  const q = (url.searchParams.get("q") || "").trim();
  const rows = q
    ? await db.select().from(games).where(and(eq(games.published, true), or(ilike(games.title, `%${q}%`), ilike(games.genre, `%${q}%`), ilike(games.creator, `%${q}%`)))).orderBy(desc(games.playing)).limit(30)
    : await db.select().from(games).where(eq(games.published, true)).orderBy(desc(games.playing));
  return json({ games: rows.map(gameDto) });
});

route("GET", "/games/:id", async (req, p) => {
  const me = await requireUser(req);
  const id = Number(p.id);
  const [g] = await db.select().from(games).where(eq(games.id, id)).limit(1);
  if (!g || (!g.published && g.ownerId !== me.id)) throw new HttpError(404, "Game not found.");
  const commentRows = await db
    .select({ r: ratings, u: users })
    .from(ratings)
    .innerJoin(users, eq(users.id, ratings.userId))
    .where(and(eq(ratings.gameId, id), sql`${ratings.comment} is not null`))
    .orderBy(desc(ratings.createdAt))
    .limit(50);
  const [mine] = await db.select().from(ratings).where(and(eq(ratings.gameId, id), eq(ratings.userId, me.id))).limit(1);
  const ids = await friendIds(me.id);
  const friendUsers = ids.length ? await db.select().from(users).where(inArray(users.id, ids)) : [];
  const friendsPlaying = friendUsers.filter((u) => presenceOf(u.id)?.gameId === id);
  return json({
    game: gameDto(g),
    myVote: mine ? (mine.liked ? "up" : "down") : null,
    friendsPlaying: await userDtos(friendsPlaying),
    comments: commentRows.map(({ r, u }) => ({
      id: r.id,
      body: r.comment,
      liked: r.liked,
      createdAt: r.createdAt,
      user: { id: u.id, username: u.username, avatarUrl: u.avatarUrl },
    })),
  });
});

route("POST", "/games/:id/rate", async (req, p) => {
  const me = await requireUser(req);
  const id = Number(p.id);
  const b = await body(req);
  const liked = Boolean(b.liked);
  const comment = typeof b.comment === "string" && b.comment.trim() ? b.comment.trim().slice(0, 300) : undefined;
  const [g] = await db.select().from(games).where(eq(games.id, id)).limit(1);
  if (!g) throw new HttpError(404, "Game not found.");
  const [prev] = await db.select().from(ratings).where(and(eq(ratings.gameId, id), eq(ratings.userId, me.id))).limit(1);
  let likes = g.likes;
  let dislikes = g.dislikes;
  if (prev) {
    if (prev.liked) likes--; else dislikes--;
    await db
      .update(ratings)
      .set({ liked, ...(comment ? { comment, createdAt: new Date() } : {}) })
      .where(eq(ratings.id, prev.id));
  } else {
    await db.insert(ratings).values({ userId: me.id, gameId: id, liked, comment: comment ?? null });
  }
  if (liked) likes++; else dislikes++;
  const [updated] = await db.update(games).set({ likes, dislikes }).where(eq(games.id, id)).returning();
  return json({ game: gameDto(updated), myVote: liked ? "up" : "down" });
});

route("POST", "/games/:id/play", async (req, p) => {
  const me = await requireUser(req);
  const id = Number(p.id);
  const b = await body(req);
  const [game] = await db.select().from(games).where(eq(games.id, id)).limit(1);
  if (!game || (!game.published && game.ownerId !== me.id)) throw new HttpError(404, "Game not found.");
  const friends = new Set(await friendIds(me.id));
  const friendId = Number(b.friendId);
  // Join a specific server (Servers list), a friend's server, or the best open one.
  const server = joinServer(
    {
      userId: me.id,
      username: me.username,
      verified: isVerified(me),
      avatarUrl: me.avatarUrl,
      chatEnabled: me.chatEnabled,
      look: lookOf(me),
    },
    {
      gameId: id,
      size: game.serverSize,
      serverId: typeof b.serverId === "string" && b.serverId ? b.serverId : undefined,
      friendId: friends.has(friendId) ? friendId : undefined,
      friendIds: friends,
    },
  );
  // a reconnect after a dropped connection isn't a new visit
  const [g] = b.rejoin
    ? [game]
    : await db
        .update(games)
        .set({ visits: sql`${games.visits} + 1`, trendScore: sql`${games.trendScore} + 1` })
        .where(eq(games.id, id))
        .returning();
  await db.update(users).set({ isOnline: true, currentGameId: id }).where(eq(users.id, me.id));
  return json({ game: gameDto(g), server: { id: server.id, count: server.count, max: server.max }, world: g.world ? JSON.parse(g.world) : null });
});

route("POST", "/servers/leave", async (req) => {
  const me = await requireUser(req);
  const b = await body(req);
  const sid = typeof b.serverId === "string" ? b.serverId : undefined;
  leaveServer(me.id, sid);
  if (!presenceOf(me.id)) await db.update(users).set({ currentGameId: null }).where(eq(users.id, me.id));
  return json({ ok: true });
});

// Called ~3x a second from inside a game: sends my position, returns everyone else's.
const syncUsers = new Map<string, { user: User; at: number }>();
route("POST", "/servers/:sid/sync", async (req, p) => {
  const token = (req.headers.get("authorization") || "").slice(7);
  const hit = syncUsers.get(token);
  let me = hit && Date.now() - hit.at < 5000 ? hit.user : null;
  if (!me) {
    me = await requireUser(req);
    syncUsers.set(token, { user: me, at: Date.now() });
    if (syncUsers.size > 500) for (const [k, v] of syncUsers) if (Date.now() - v.at > 5000) syncUsers.delete(k);
  }
  const b = await body(req);
  return json(syncServer(p.sid, me.id, { state: b.s as never, say: b.say, since: Number(b.since) || 0 }));
});

route("GET", "/games/:id/servers", async (req, p) => {
  const me = await requireUser(req);
  const id = Number(p.id);
  const [game] = await db.select().from(games).where(eq(games.id, id)).limit(1);
  if (!game) throw new HttpError(404, "Game not found.");
  const friends = new Set(await friendIds(me.id));
  // only the first few faces are shown on a card, so don't ship every avatar
  const all = listRooms(id, friends).map((r) => ({ ...r, hasFriend: r.players.some((x) => x.isFriend), players: r.players.slice(0, 5) }));
  const mine = presenceOf(me.id);
  return json({
    game: { id: game.id, title: game.title, thumbnailUrl: game.thumbnailUrl },
    serverSize: game.serverSize,
    myServerId: mine?.gameId === id ? mine.serverId : null,
    friendsServers: all.filter((r) => r.hasFriend),
    servers: all.filter((r) => !r.hasFriend),
  });
});


// ---------------------------------------------------------------- Rokori Studio (make your own games)
const PART_TYPES = ["solid", "lava", "bounce", "spawn", "checkpoint", "coin", "finish"] as const;
const MAX_PARTS = 300;
const num = (v: unknown, lo: number, hi: number, d = 0) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(hi, Math.max(lo, Math.round(n * 100) / 100)) : d;
};
const MATERIALS = ["plastic", "wood", "grass", "brick", "concrete", "sand", "metal", "ice", "glass", "neon"];
const KIND_NAMES: Record<string, string> = { solid: "Block", lava: "Lava", bounce: "Bounce pad", spawn: "SpawnLocation", checkpoint: "Checkpoint", coin: "Coin", finish: "Finish" };
const MAX_SCRIPT = 3000, MAX_PART_SCRIPTS = 6, MAX_GLOBAL_SCRIPTS = 10;
const hex = (v: unknown, d: string) => (typeof v === "string" && /^#[0-9a-fA-F]{6}$/.test(v) ? v : d);
const cleanText = (v: unknown, max: number, d: string) => String(v ?? "").replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, max) || d;
/** RokoScript source is just text here; it only ever runs inside the game page's sandboxed interpreter (public/rokoscript.js). */
function cleanScripts(raw: unknown, max: number) {
  return (Array.isArray(raw) ? raw : []).slice(0, max).map((r) => {
    const s = (r ?? {}) as Record<string, unknown>;
    return { n: cleanText(s.n, 24, "Script"), code: String(s.code ?? "").replace(/\r/g, "").slice(0, MAX_SCRIPT), on: s.on !== false };
  });
}
/** Only ever store a clean, bounded world (v2): known part types and materials, numbers in range, #rrggbb colors, bounded scripts. v1 worlds are upgraded with defaults. */
function cleanWorld(raw: unknown) {
  const w = (raw && typeof raw === "object" ? raw : {}) as { parts?: unknown; env?: unknown; scripts?: unknown };
  const e = (w.env && typeof w.env === "object" ? w.env : {}) as Record<string, unknown>;
  const env = { sky: hex(e.sky, "#8fd3ff"), br: num(e.br, 0.3, 2, 1), fog: num(e.fog, 0, 500, 0), gr: num(e.gr, 10, 150, 62), ws: num(e.ws, 4, 40, 15), jp: num(e.jp, 8, 60, 22) };
  const parts = (Array.isArray(w.parts) ? w.parts : []).slice(0, MAX_PARTS).flatMap((r) => {
    const p = (r ?? {}) as Record<string, unknown>;
    if (!PART_TYPES.includes(p.t as never)) return [];
    const t = p.t as string;
    return [{
      t, n: cleanText(p.n, 24, KIND_NAMES[t]),
      x: num(p.x, -500, 500), y: num(p.y, -200, 500), z: num(p.z, -500, 500),
      w: num(p.w, 0.5, 200, 4), h: num(p.h, 0.2, 200, 1), d: num(p.d, 0.5, 200, 4), r: num(p.r, -360, 360, 0),
      c: hex(p.c, "#9aa0a6"), m: MATERIALS.includes(p.m as string) ? (p.m as string) : "plastic", a: num(p.a, 0, 1, 0),
      cc: p.cc !== false, ct: p.ct !== false, bp: num(p.bp, 10, 120, 46), cv: Math.round(num(p.cv, 1, 100, 1)),
      s: cleanScripts(p.s, MAX_PART_SCRIPTS),
    }];
  });
  return { v: 2, env, scripts: cleanScripts(w.scripts, MAX_GLOBAL_SCRIPTS), parts };
}
const DEFAULT_WORLD = {
  v: 2,
  env: { sky: "#8fd3ff", br: 1, fog: 0, gr: 62, ws: 15, jp: 22 },
  scripts: [],
  parts: [
    { t: "solid", n: "Baseplate", x: 0, y: -1, z: 0, w: 80, h: 2, d: 80, r: 0, c: "#5fae5f", m: "grass", a: 0, cc: true, ct: true, bp: 46, cv: 1, s: [] },
    { t: "spawn", n: "SpawnLocation", x: 0, y: 0.25, z: 0, w: 4, h: 0.5, d: 4, r: 0, c: "#335FFF", m: "plastic", a: 0, cc: true, ct: true, bp: 46, cv: 1, s: [] },
  ],
};
const thumbFor = (title: string) => {
  const hue = [...title].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 360, 17);
  const letter = (title.trim()[0] ?? "R").toUpperCase().replace(/[<>&"']/g, "R");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="300" height="300"><rect width="300" height="300" fill="hsl(${hue},60%,40%)"/><rect y="200" width="300" height="100" fill="hsl(${hue},55%,28%)"/><text x="150" y="175" font-size="150" font-family="sans-serif" font-weight="800" fill="#fff" text-anchor="middle">${letter}</text></svg>`;
  return `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;
};
const myGame = async (me: User, id: number) => {
  const [g] = await db.select().from(games).where(and(eq(games.id, id), eq(games.ownerId, me.id))).limit(1);
  if (!g) throw new HttpError(404, "Game not found.");
  return g;
};
const studioDto = (g: Game) => ({
  id: g.id, title: g.title, description: g.description, published: g.published, serverSize: g.serverSize,
  thumbnailUrl: g.thumbnailUrl, visits: g.visits, parts: g.world ? (JSON.parse(g.world).parts?.length ?? 0) : 0,
});

route("GET", "/studio/games", async (req) => {
  const me = await requireUser(req);
  const rows = await db.select().from(games).where(eq(games.ownerId, me.id)).orderBy(desc(games.id));
  return json({ games: rows.map(studioDto) });
});

route("POST", "/studio/games", async (req) => {
  const me = await requireUser(req);
  const b = await body(req);
  const title = String(b.title ?? "").trim().slice(0, 40);
  if (title.length < 3) throw new HttpError(400, "Give your game a name (at least 3 characters).");
  const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(games).where(eq(games.ownerId, me.id));
  if (n >= 20) throw new HttpError(400, "You can have up to 20 games. Delete one to make a new one.");
  const [g] = await db
    .insert(games)
    .values({ title, creator: me.username, genre: "Creator", description: "Made in Rokori Studio.", thumbnailUrl: thumbFor(title), published: false, ownerId: me.id, world: JSON.stringify(DEFAULT_WORLD), isFeatured: false })
    .returning();
  return json({ game: studioDto(g) });
});

route("GET", "/studio/games/:id", async (req, p) => {
  const me = await requireUser(req);
  const g = await myGame(me, Number(p.id));
  return json({ game: studioDto(g), world: g.world ? JSON.parse(g.world) : DEFAULT_WORLD });
});

route("PUT", "/studio/games/:id", async (req, p) => {
  const me = await requireUser(req);
  const g = await myGame(me, Number(p.id));
  const b = await body(req);
  const set: Partial<typeof games.$inferInsert> = {};
  if (typeof b.title === "string") {
    const t = b.title.trim().slice(0, 40);
    if (t.length < 3) throw new HttpError(400, "Give your game a name (at least 3 characters).");
    set.title = t;
    if (t !== g.title) set.thumbnailUrl = thumbFor(t);
  }
  if (typeof b.description === "string") set.description = b.description.trim().slice(0, 600) || "Made in Rokori Studio.";
  if (b.serverSize !== undefined) set.serverSize = Math.round(num(b.serverSize, 1, 12, g.serverSize));
  if (b.world !== undefined) {
    const w = JSON.stringify(cleanWorld(b.world));
    if (w.length > 250_000) throw new HttpError(400, "This world is too big. Remove some parts or shorten your scripts.");
    set.world = w;
  }
  if (!Object.keys(set).length) return json({ game: studioDto(g) });
  const [u] = await db.update(games).set(set).where(eq(games.id, g.id)).returning();
  return json({ game: studioDto(u) });
});

route("POST", "/studio/games/:id/publish", async (req, p) => {
  const me = await requireUser(req);
  const g = await myGame(me, Number(p.id));
  const b = await body(req);
  const publish = !!b.published;
  if (publish) {
    const parts = (g.world ? JSON.parse(g.world).parts : []) as { t: string }[];
    if (!parts.some((x) => x.t === "spawn")) throw new HttpError(400, "Add a Spawn pad before publishing so players know where to start.");
    if (parts.length < 2) throw new HttpError(400, "Build something first, your world is empty.");
  }
  const [u] = await db.update(games).set({ published: publish, isFeatured: false }).where(eq(games.id, g.id)).returning();
  return json({ game: studioDto(u) });
});

route("DELETE", "/studio/games/:id", async (req, p) => {
  const me = await requireUser(req);
  const g = await myGame(me, Number(p.id));
  await db.delete(games).where(eq(games.id, g.id));
  return json({ ok: true });
});

// Small blue dots: unread chats, pending friend requests, unread notifications.
route("GET", "/badges", async (req) => {
  const me = await requireUser(req);
  const count = async (q: PromiseLike<{ n: number }[]>) => (await q)[0]?.n ?? 0;
  const [unreadMessages, friendRequests, unreadNotifications] = await Promise.all([
    me.chatEnabled
      ? count(db.select({ n: sql<number>`count(*)::int` }).from(messages).where(and(eq(messages.recipientId, me.id), eq(messages.isRead, false))))
      : 0,
    count(db.select({ n: sql<number>`count(*)::int` }).from(friendships).where(and(eq(friendships.addresseeId, me.id), eq(friendships.status, "pending")))),
    count(db.select({ n: sql<number>`count(*)::int` }).from(notifications).where(and(eq(notifications.userId, me.id), eq(notifications.isRead, false)))),
  ]);
  return json({ unreadMessages, friendRequests, unreadNotifications });
});

route("GET", "/friends", async (req) => {
  const me = await requireUser(req);
  const rows = await db
    .select()
    .from(friendships)
    .where(or(eq(friendships.requesterId, me.id), eq(friendships.addresseeId, me.id)));
  const other = (r: (typeof rows)[number]) => (r.requesterId === me.id ? r.addresseeId : r.requesterId);
  const allIds = [...new Set(rows.map(other))];
  const people = allIds.length ? await db.select().from(users).where(inArray(users.id, allIds)) : [];
  const dtos = new Map((await userDtos(people)).map((d) => [d.id, d]));
  const pick = (f: (r: (typeof rows)[number]) => boolean) =>
    rows.filter(f).map((r) => dtos.get(other(r))!).filter(Boolean);
  const friends = pick((r) => r.status === "accepted").sort(
    (a, b) => Number(b.isOnline) - Number(a.isOnline) || a.username.localeCompare(b.username),
  );
  return json({
    friends,
    incoming: pick((r) => r.status === "pending" && r.addresseeId === me.id),
    outgoing: pick((r) => r.status === "pending" && r.requesterId === me.id),
  });
});

route("GET", "/users/search", async (req, _p, url) => {
  const me = await requireUser(req);
  const q = (url.searchParams.get("q") || "").trim().toLowerCase().replace(/[%_\\]/g, (c) => `\\${c}`);
  if (!q) return json({ users: [] });
  const found = await db
    .select()
    .from(users)
    .where(and(ilike(users.usernameLower, `%${q}%`), ne(users.id, me.id)))
    .orderBy(asc(users.usernameLower))
    .limit(25);
  const ids = found.map((u) => u.id);
  const rels = ids.length
    ? await db
        .select()
        .from(friendships)
        .where(
          or(
            and(eq(friendships.requesterId, me.id), inArray(friendships.addresseeId, ids)),
            and(eq(friendships.addresseeId, me.id), inArray(friendships.requesterId, ids)),
          ),
        )
    : [];
  const dtos = await userDtos(found);
  return json({
    users: dtos.map((d) => {
      const r = rels.find((x) => x.requesterId === d.id || x.addresseeId === d.id);
      const relation = !r ? "none" : r.status === "accepted" ? "friends" : r.requesterId === me.id ? "outgoing" : "incoming";
      return { ...d, relation };
    }),
  });
});

route("POST", "/friends/request", async (req) => {
  const me = await requireUser(req);
  const targetId = Number((await body(req)).userId);
  if (!targetId || targetId === me.id) throw new HttpError(400, "Invalid user.");
  const [target] = await db.select().from(users).where(eq(users.id, targetId)).limit(1);
  if (!target) throw new HttpError(404, "User not found.");
  const [existing] = await db
    .select()
    .from(friendships)
    .where(
      or(
        and(eq(friendships.requesterId, me.id), eq(friendships.addresseeId, targetId)),
        and(eq(friendships.requesterId, targetId), eq(friendships.addresseeId, me.id)),
      ),
    )
    .limit(1);
  if (existing) {
    // They already asked us: sending a request back accepts it.
    if (existing.status === "pending" && existing.addresseeId === me.id) {
      await db.update(friendships).set({ status: "accepted" }).where(eq(friendships.id, existing.id));
      return json({ relation: "friends" });
    }
    return json({ relation: existing.status === "accepted" ? "friends" : "outgoing" });
  }
  // Demo accounts accept instantly so the flow can be tried end to end.
  const status = target.isSeed ? "accepted" : "pending";
  await db.insert(friendships).values({ requesterId: me.id, addresseeId: targetId, status });
  if (status === "accepted") {
    await db.insert(notifications).values({
      userId: me.id, type: "friend_accepted", title: "Friend request accepted",
      body: `${target.username} is now your friend.`, actorId: target.id,
    });
  } else {
    await db.insert(notifications).values({
      userId: target.id, type: "friend_request", title: "New friend request",
      body: `${me.username} sent you a friend request.`, actorId: me.id,
    });
  }
  return json({ relation: status === "accepted" ? "friends" : "outgoing" });
});

route("POST", "/friends/accept", async (req) => {
  const me = await requireUser(req);
  const fromId = Number((await body(req)).userId);
  const [r] = await db
    .update(friendships)
    .set({ status: "accepted" })
    .where(and(eq(friendships.requesterId, fromId), eq(friendships.addresseeId, me.id), eq(friendships.status, "pending")))
    .returning();
  if (!r) throw new HttpError(404, "Friend request not found.");
  await db.insert(notifications).values({
    userId: fromId, type: "friend_accepted", title: "Friend request accepted",
    body: `${me.username} accepted your friend request.`, actorId: me.id,
  });
  return json({ relation: "friends" });
});

route("POST", "/friends/remove", async (req) => {
  const me = await requireUser(req);
  const otherId = Number((await body(req)).userId);
  await db
    .delete(friendships)
    .where(
      or(
        and(eq(friendships.requesterId, me.id), eq(friendships.addresseeId, otherId)),
        and(eq(friendships.requesterId, otherId), eq(friendships.addresseeId, me.id)),
      ),
    );
  return json({ relation: "none" });
});

route("GET", "/notifications", async (req) => {
  const me = await requireUser(req);
  const rows = await db
    .select()
    .from(notifications)
    .where(eq(notifications.userId, me.id))
    .orderBy(desc(notifications.createdAt))
    .limit(100);
  const actorIds = [...new Set(rows.map((r) => r.actorId).filter((x): x is number => !!x))];
  const actors = actorIds.length ? await db.select().from(users).where(inArray(users.id, actorIds)) : [];
  const gameIds = [...new Set(rows.map((r) => r.gameId).filter((x): x is number => !!x))];
  const gameRows = gameIds.length ? await db.select().from(games).where(inArray(games.id, gameIds)) : [];
  return json({
    notifications: rows.map((r) => {
      const a = actors.find((x) => x.id === r.actorId);
      const g = gameRows.find((x) => x.id === r.gameId);
      return {
        id: r.id, type: r.type, title: r.title, body: r.body, isRead: r.isRead, createdAt: r.createdAt,
        actor: a ? { id: a.id, username: a.username, avatarUrl: a.avatarUrl } : null,
        game: g ? { id: g.id, title: g.title, thumbnailUrl: g.thumbnailUrl } : null,
      };
    }),
  });
});

route("POST", "/notifications/read-all", async (req) => {
  const me = await requireUser(req);
  await db.update(notifications).set({ isRead: true }).where(eq(notifications.userId, me.id));
  return json({ ok: true });
});

route("GET", "/conversations", async (req) => {
  const me = await requireUser(req);
  if (!me.chatEnabled) return json({ chatEnabled: false, conversations: [] });
  const msgs = await db
    .select()
    .from(messages)
    .where(or(eq(messages.senderId, me.id), eq(messages.recipientId, me.id)))
    .orderBy(desc(messages.createdAt))
    .limit(500);
  const ids = await friendIds(me.id);
  const partnerIds = [...new Set([...msgs.map((m) => (m.senderId === me.id ? m.recipientId : m.senderId)), ...ids])];
  const people = partnerIds.length ? await db.select().from(users).where(inArray(users.id, partnerIds)) : [];
  const dtos = await userDtos(people);
  const conversations = dtos
    .map((d) => {
      const thread = msgs.filter((m) => m.senderId === d.id || m.recipientId === d.id);
      const last = thread[0];
      return {
        user: d,
        lastMessage: last ? { body: last.body, createdAt: last.createdAt, fromMe: last.senderId === me.id } : null,
        unread: thread.filter((m) => m.recipientId === me.id && !m.isRead).length,
      };
    })
    .sort((a, b) => {
      const ta = a.lastMessage ? new Date(a.lastMessage.createdAt).getTime() : 0;
      const tb = b.lastMessage ? new Date(b.lastMessage.createdAt).getTime() : 0;
      return tb - ta || Number(b.user.isOnline) - Number(a.user.isOnline);
    });
  return json({ chatEnabled: true, conversations });
});

route("GET", "/messages/:userId", async (req, p) => {
  const me = await requireUser(req);
  if (!me.chatEnabled) throw new HttpError(403, "Chat is turned off for this account.");
  const otherId = Number(p.userId);
  const [other] = await db.select().from(users).where(eq(users.id, otherId)).limit(1);
  if (!other) throw new HttpError(404, "User not found.");
  const thread = await db
    .select()
    .from(messages)
    .where(
      or(
        and(eq(messages.senderId, me.id), eq(messages.recipientId, otherId)),
        and(eq(messages.senderId, otherId), eq(messages.recipientId, me.id)),
      ),
    )
    .orderBy(asc(messages.createdAt))
    .limit(300);
  await db
    .update(messages)
    .set({ isRead: true })
    .where(and(eq(messages.senderId, otherId), eq(messages.recipientId, me.id), eq(messages.isRead, false)));
  const [dto] = await userDtos([other]);
  return json({
    user: dto,
    messages: thread.map((m) => ({ id: m.id, body: m.body, createdAt: m.createdAt, fromMe: m.senderId === me.id })),
  });
});

route("POST", "/messages/:userId", async (req, p) => {
  const me = await requireUser(req);
  if (!me.chatEnabled) throw new HttpError(403, "Chat is turned off for this account.");
  const otherId = Number(p.userId);
  const text = String((await body(req)).body || "").trim().slice(0, 500);
  if (!text) throw new HttpError(400, "Message cannot be empty.");
  const ids = await friendIds(me.id);
  if (!ids.includes(otherId)) throw new HttpError(403, "You can only chat with friends.");
  const [other] = await db.select().from(users).where(eq(users.id, otherId)).limit(1);
  const [sent] = await db.insert(messages).values({ senderId: me.id, recipientId: otherId, body: text }).returning();
  const out = [{ id: sent.id, body: sent.body, createdAt: sent.createdAt, fromMe: true }];
  if (other?.isSeed && other.isOnline) {
    const reply = CANNED[(sent.id + otherId) % CANNED.length];
    const [r] = await db
      .insert(messages)
      .values({ senderId: otherId, recipientId: me.id, body: reply, isRead: true, createdAt: new Date(Date.now() + 1500) })
      .returning();
    out.push({ id: r.id, body: r.body, createdAt: r.createdAt, fromMe: false });
  }
  return json({ messages: out });
});

// ---------------------------------------------------------------- entry

export default async (req: Request) => {
  const url = new URL(req.url);
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: corsHeaders });
  try {
    for (const r of routes) {
      if (r.method !== req.method) continue;
      const m = r.pattern.exec({ pathname: url.pathname });
      if (m) return withCors(await r.handler(req, (m.pathname.groups ?? {}) as Record<string, string>, url));
    }
    return withCors(json({ error: "Not found" }, 404));
  } catch (e) {
    if (e instanceof HttpError || e instanceof ServerError) return withCors(json({ error: e.message }, e.status));
    console.error(e);
    return withCors(json({ error: "Something went wrong. Please try again." }, 500));
  }
};

// Native builds call the API cross-origin, so allow bearer-token requests from anywhere.
const corsHeaders = {
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "authorization, content-type",
  "access-control-allow-methods": "GET, POST, PUT, DELETE, OPTIONS",
};
function withCors(res: Response) {
  for (const [k, v] of Object.entries(corsHeaders)) res.headers.set(k, v);
  return res;
}


// ---------------------------------------------------------------- avatar & Rokur
const PRICES: Record<string, number> = { hat: 15, face: 10, outerwear: 20, back: 20, shoulder: 25, gear: 30 };
const list = (s: unknown) => String(s ?? "").split(",").filter(Boolean);
const avatarState = (u: User) => ({ avatar: u.avatar ? JSON.parse(u.avatar) : null, owned: list(u.owned), coins: u.coins, prices: PRICES });

route("GET", "/avatar", async (req) => json(avatarState(await requireUser(req))));

route("POST", "/avatar", async (req) => {
  const me = await requireUser(req);
  const b = await body(req);
  const a = (b.avatar ?? {}) as Record<string, unknown>;
  const owned = list(me.owned);
  const clean: Record<string, string> = {};
  clean.shirt = "#335FFF";
  clean.pants = "#2b2d33";
  for (const k of ["skin"]) if (/^#[0-9a-f]{3,6}$/i.test(String(a[k]))) clean[k] = String(a[k]);
  clean.gender = a.gender === "f" ? "f" : "m";
  clean.items = list(a.items).filter((i) => /^[a-z]+$/.test(i) && (!PRICES[i] || owned.includes(i))).join(",");
  const head = typeof b.head === "string" && b.head.startsWith("data:image/png;base64,") && b.head.length < 150000 ? b.head : null;
  const [u] = await db.update(users).set({ avatar: JSON.stringify(clean), ...(head ? { avatarUrl: head } : {}) }).where(eq(users.id, me.id)).returning();
  return json(avatarState(u));
});

route("POST", "/avatar/buy", async (req) => {
  const me = await requireUser(req);
  const item = String((await body(req)).item);
  const price = PRICES[item];
  if (!price) throw new HttpError(400, "This item is not for sale.");
  if (list(me.owned).includes(item)) return json(avatarState(me));
  const [u] = await db
    .update(users)
    .set({ coins: sql`${users.coins} - ${price}`, owned: sql`${users.owned} || ${"," + item}` })
    .where(and(eq(users.id, me.id), sql`${users.coins} >= ${price}`, sql`position(${"," + item} in ${users.owned}) = 0`))
    .returning();
  if (!u) throw new HttpError(400, "Not enough Rokur.");
  return json(avatarState(u));
});

route("GET", "/profile/:id", async (req, p) => {
  await requireUser(req);
  const [u] = await db.select().from(users).where(eq(users.id, Number(p.id))).limit(1);
  if (!u) throw new HttpError(404, "Player not found.");
  const [dto] = await userDtos([u]);
  return json({ user: dto, avatar: u.avatar ? JSON.parse(u.avatar) : null, friends: (await friendIds(u.id)).length, prices: PRICES });
});
