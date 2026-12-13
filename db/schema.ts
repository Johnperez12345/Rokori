import {
  pgTable,
  serial,
  text,
  timestamp,
  integer,
  boolean,
  date,
  uniqueIndex,
  index,
} from "drizzle-orm/pg-core";

// App users. Accounts are username + password only; `internalEmail` is a
// synthetic `username@app.local` address kept for internal bookkeeping and is
// never shown to or collected from the user.
export const users = pgTable(
  "users",
  {
    id: serial().primaryKey(),
    username: text().notNull(),
    usernameLower: text("username_lower").notNull(),
    internalEmail: text("internal_email").notNull(),
    passwordHash: text("password_hash").notNull(),
    birthdate: date().notNull(),
    chatEnabled: boolean("chat_enabled").notNull().default(true),
    avatarUrl: text("avatar_url").notNull(),
    isOnline: boolean("is_online").notNull().default(false),
    currentGameId: integer("current_game_id"),
    coins: integer().notNull().default(0),
    avatar: text(),
    owned: text().notNull().default(""),
    isSeed: boolean("is_seed").notNull().default(false),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("users_username_lower_idx").on(t.usernameLower),
    uniqueIndex("users_internal_email_idx").on(t.internalEmail),
  ],
);

export const sessions = pgTable(
  "sessions",
  {
    tokenHash: text("token_hash").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    expiresAt: timestamp("expires_at").notNull(),
  },
  (t) => [index("sessions_user_idx").on(t.userId)],
);

export const games = pgTable("games", {
  id: serial().primaryKey(),
  title: text().notNull(),
  creator: text().notNull(),
  genre: text().notNull(),
  description: text().notNull(),
  thumbnailUrl: text("thumbnail_url").notNull(),
  likes: integer().notNull().default(0),
  dislikes: integer().notNull().default(0),
  visits: integer().notNull().default(0),
  playing: integer().notNull().default(0),
  trendScore: integer("trend_score").notNull().default(0),
  isFeatured: boolean("is_featured").notNull().default(false),
  // max players in one live server of this game
  serverSize: integer("server_size").notNull().default(6),
  // games made in Rokori Studio: owner, the world (JSON parts) and whether others can see/play it
  published: boolean().notNull().default(true),
  ownerId: integer("owner_id"),
  world: text(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// Friend requests and friendships. status = 'pending' | 'accepted'.
export const friendships = pgTable(
  "friendships",
  {
    id: serial().primaryKey(),
    requesterId: integer("requester_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    addresseeId: integer("addressee_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    status: text().notNull().default("pending"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("friendships_pair_idx").on(t.requesterId, t.addresseeId),
    index("friendships_addressee_idx").on(t.addresseeId),
  ],
);

export const notifications = pgTable(
  "notifications",
  {
    id: serial().primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    type: text().notNull(),
    title: text().notNull(),
    body: text().notNull(),
    actorId: integer("actor_id").references(() => users.id, { onDelete: "set null" }),
    gameId: integer("game_id").references(() => games.id, { onDelete: "set null" }),
    isRead: boolean("is_read").notNull().default(false),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [index("notifications_user_idx").on(t.userId)],
);

export const messages = pgTable(
  "messages",
  {
    id: serial().primaryKey(),
    senderId: integer("sender_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    recipientId: integer("recipient_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    body: text().notNull(),
    isRead: boolean("is_read").notNull().default(false),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [
    index("messages_sender_idx").on(t.senderId),
    index("messages_recipient_idx").on(t.recipientId),
  ],
);

// One vote (and optional comment) per user per game.
export const ratings = pgTable(
  "ratings",
  {
    id: serial().primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    gameId: integer("game_id")
      .notNull()
      .references(() => games.id, { onDelete: "cascade" }),
    liked: boolean().notNull(),
    comment: text(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [uniqueIndex("ratings_user_game_idx").on(t.userId, t.gameId)],
);
