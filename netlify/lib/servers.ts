// Live game servers ("rooms"). Presence is kept in memory on the Node server:
// positions change several times a second, so they don't belong in Postgres,
// and a player who disappears simply times out. Render runs a single instance.

export type Look = { skin: string; shirt: string; pants: string; items: string; gender: string };
/** x,y,z = position, r = facing, e = emote, w = walking, a = in the air */
export type PlayerState = { x: number; y: number; z: number; r: number; e: string; w: 0 | 1; a: 0 | 1 };
export type ChatLine = { seq: number; userId: number; name: string; text: string };

type Member = {
  userId: number;
  username: string;
  verified: boolean;
  avatarUrl: string | null;
  chatEnabled: boolean;
  look: Look;
  state: PlayerState | null;
  lastSeen: number;
};
type Room = {
  id: string;
  gameId: number;
  size: number;
  createdAt: number;
  members: Map<number, Member>;
  chat: ChatLine[];
  seq: number;
};

export const IDLE_MS = 20_000;
const CHAT_KEEP = 40;

const rooms = new Map<string, Room>();
const roomOfUser = new Map<number, string>();

export class ServerError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

const newId = () => {
  const hex = () => Math.floor(Math.random() * 0x10000).toString(16).padStart(4, "0");
  let id = `${hex()}-${hex()}`;
  while (rooms.has(id)) id = `${hex()}-${hex()}`;
  return id;
};

/** Drops players that stopped syncing (app closed, lost signal) and empty rooms. */
export function sweep(now = Date.now()) {
  for (const room of rooms.values()) {
    for (const m of room.members.values()) {
      if (now - m.lastSeen > IDLE_MS) {
        room.members.delete(m.userId);
        if (roomOfUser.get(m.userId) === room.id) roomOfUser.delete(m.userId);
      }
    }
    if (!room.members.size) rooms.delete(room.id);
  }
}

/** Leaves the player's server. With `onlyServerId`, a late "leave" for a server they already left does nothing. */
export function leave(userId: number, onlyServerId?: string) {
  const id = roomOfUser.get(userId);
  if (onlyServerId && id !== onlyServerId) return;
  roomOfUser.delete(userId);
  const room = id ? rooms.get(id) : undefined;
  if (!room) return;
  room.members.delete(userId);
  if (!room.members.size) rooms.delete(room.id);
}

export type Joiner = Omit<Member, "state" | "lastSeen">;

export type JoinOptions = {
  gameId: number;
  size: number;
  /** a specific server picked from the Servers list */
  serverId?: string;
  /** join the server this friend is playing in */
  friendId?: number;
  friendIds: Set<number>;
  now?: number;
};

/** Puts a player into a server and returns it. Throws ServerError when it can't. */
export function join(me: Joiner, o: JoinOptions) {
  const now = o.now ?? Date.now();
  sweep(now);

  const current = roomOfUser.get(me.userId);
  let room: Room | undefined;

  if (o.serverId) {
    room = rooms.get(o.serverId);
    if (!room || room.gameId !== o.gameId) throw new ServerError(404, "This server is no longer available.");
  } else if (o.friendId) {
    const fr = roomOfUser.get(o.friendId);
    const target = fr ? rooms.get(fr) : undefined;
    if (target && target.gameId === o.gameId) room = target;
  }
  if (!room && !o.serverId && current) {
    // already playing this game: stay put (Play pressed twice, screen re-opened)
    const mine = rooms.get(current);
    if (mine && mine.gameId === o.gameId) room = mine;
  }
  if (!room) {
    // best open server: the one with the most friends, then the busiest one
    let best = -1;
    for (const r of rooms.values()) {
      if (r.gameId !== o.gameId || r.members.size >= r.size) continue;
      let friends = 0;
      for (const id of r.members.keys()) if (o.friendIds.has(id)) friends++;
      const score = friends * 1000 + r.members.size;
      if (score > best) {
        best = score;
        room = r;
      }
    }
  }
  if (!room) {
    room = { id: newId(), gameId: o.gameId, size: Math.max(1, o.size), createdAt: now, members: new Map(), chat: [], seq: 0 };
    rooms.set(room.id, room);
  }

  const already = room.members.has(me.userId);
  if (!already && room.members.size >= room.size) throw new ServerError(409, "This server is full. Please wait for a spot to open.");
  if (current && current !== room.id) leave(me.userId);

  const prev = room.members.get(me.userId);
  room.members.set(me.userId, { ...me, state: prev?.state ?? null, lastSeen: now });
  roomOfUser.set(me.userId, room.id);
  return roomDto(room, o.friendIds);
}

export type SyncInput = { state?: Partial<PlayerState> | null; say?: unknown; since?: number; now?: number };

const num = (v: unknown, lo: number, hi: number, dflt = 0) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : dflt;
};

/** Stores my position/chat and returns everybody else plus chat I haven't seen. */
export function sync(roomId: string, userId: number, input: SyncInput) {
  const now = input.now ?? Date.now();
  sweep(now);
  const room = rooms.get(roomId);
  const me = room?.members.get(userId);
  if (!room || !me) throw new ServerError(404, "You are not in this server anymore.");
  me.lastSeen = now;

  const s = input.state;
  if (s && typeof s === "object") {
    me.state = {
      x: num(s.x, -5000, 5000),
      y: num(s.y, -500, 5000),
      z: num(s.z, -5000, 5000),
      r: num(s.r, -10, 10),
      e: typeof s.e === "string" && /^[a-z]{0,12}$/.test(s.e) ? s.e : "",
      w: s.w ? 1 : 0,
      a: s.a ? 1 : 0,
    };
  }

  const lines = (Array.isArray(input.say) ? input.say : input.say ? [input.say] : []).slice(0, 3);
  if (me.chatEnabled) {
    for (const l of lines) {
      const text = String(l ?? "").replace(/\s+/g, " ").trim().slice(0, 100);
      if (!text) continue;
      room.chat.push({ seq: ++room.seq, userId, name: me.username, text });
    }
    if (room.chat.length > CHAT_KEEP) room.chat.splice(0, room.chat.length - CHAT_KEEP);
  }

  const since = num(input.since, 0, Number.MAX_SAFE_INTEGER);
  const players = [...room.members.values()]
    .filter((m) => m.userId !== userId && m.state)
    .map((m) => ({ id: m.userId, name: m.username, verified: m.verified, look: m.look, s: m.state! }));
  const chat = me.chatEnabled ? room.chat.filter((c) => c.seq > since && c.userId !== userId) : [];
  return { players, chat, seq: room.seq, count: room.members.size, max: room.size };
}

type Mini = { id: number; username: string; avatarUrl: string | null; isFriend: boolean };
function roomDto(room: Room, friendIds: Set<number>) {
  const players: Mini[] = [...room.members.values()].map((m) => ({
    id: m.userId,
    username: m.username,
    avatarUrl: m.avatarUrl,
    isFriend: friendIds.has(m.userId),
  }));
  // friends first so their faces are the ones shown on the card
  players.sort((a, b) => Number(b.isFriend) - Number(a.isFriend));
  return { id: room.id, gameId: room.gameId, count: room.members.size, max: room.size, players };
}
export type RoomDto = ReturnType<typeof roomDto>;

export function listRooms(gameId: number, friendIds: Set<number>, now = Date.now()) {
  sweep(now);
  return [...rooms.values()].filter((r) => r.gameId === gameId).map((r) => roomDto(r, friendIds));
}

/** Where is this player right now? */
export function presenceOf(userId: number, now = Date.now()) {
  sweep(now);
  const id = roomOfUser.get(userId);
  const room = id ? rooms.get(id) : undefined;
  return room ? { serverId: room.id, gameId: room.gameId } : null;
}

export function playersIn(gameId: number, now = Date.now()) {
  sweep(now);
  let n = 0;
  for (const r of rooms.values()) if (r.gameId === gameId) n += r.members.size;
  return n;
}

/** test helper */
export function _reset() {
  rooms.clear();
  roomOfUser.clear();
}
