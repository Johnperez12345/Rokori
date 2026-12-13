# Rokori — Build Plan

An original game-platform mobile app (Expo + React Native + TypeScript, also exported to web) with username-only accounts.

## Milestones
1. [x] Project setup: Expo SDK 58, expo-router, web export, Netlify config
2. [x] Database schema (users, sessions, games, friendships, notifications, messages, ratings) + migrations
3. [x] Seed data: 20 games, 10 friends (with online status/current game) plus extra community accounts and comments
4. [x] API (`/api/*` Netlify Function): username availability, sign up (birthday, under-13 chat lock, synthetic `username@app.local`), log in/out, session, home feed, charts, search, game detail/rate/play, friends search/request/accept, notifications, conversations & messages
5. [x] App shell: `app/` routes, theme tokens, APP_NAME constant, original Rokori logo, API client with persisted session (AsyncStorage)
6. [x] Auth screens: Welcome, Sign Up (Month/Day/Year, live username check, password rules, eye toggle), Log In, Account Recovery
7. [x] Home: TopBar, tab row (For you / Charts / Plus + New chip), friends row, featured card, 2-column GameCard grid, BottomTabs
8. [x] Other screens: side drawer, Search, Charts, Game detail, Notifications, Chat list + thread, Me tab, Add Friends
9. [ ] Polish: skeleton loaders, pull to refresh, transitions, safe areas

10. [x] 3D world: `public/game3d.html` (three.js obby + plaza, joystick/jump, bots) shown in WebView (native) or iframe (web); 3D avatar editor (colors saved on device)
11. [x] Live servers: players in the same server see each other in the 3D world (position sync + in-server chat), Join a friend / pick a server, Servers screen, Server Size per game
12. [x] Blue unread badges: Chat tab, Add friends, drawer, hamburger dot (`GET /api/badges`)
13. [ ] Moments feed, Communities/Trades/Plus/Gift Cards, private servers (Plus), avatar items shop

14. [x] Roblox-style polish: tap animations on every button (`src/Tap.tsx`), "Server is full -> Wait to join" dialog, friends chat opens over the game (`src/GameChat.tsx`, never leaves the server), browser shows "Install Rokori to play", game turns the phone to landscape (`src/orientation*.ts`)

15. [x] Rokori Studio: make your own games (drawer > Create). `app/studio/*` (my games + editor), `public/studio.html` (three.js editor: add/move/size/color parts, undo), `/api/studio/*` (create, save, publish, delete), games made there are `games` rows with `owner_id` + `world` JSON (`published=false` until published); `public/game3d.html?custom=1` builds the world sent by `setWorld()`

16. [x] Studio v2 (Roblox-style): dock with Insert / Explorer / Properties / Scripts tabs; per-part properties (Name, Position, Size, Rotation Y, Color, Material, Transparency, CanCollide, CanTouch, BouncePower, CoinValue); Lighting, Workspace gravity and StarterPlayer (WalkSpeed, JumpPower) properties; drag to move, Undo/Redo; RokoScript (`public/rokoscript.js`) scripts inside parts and global scripts with templates, syntax Check and on-screen errors while testing; moving platforms carry the player
17. [ ] Studio ideas: scale/rotate gizmos, groups/models, Touched for other players, shared (server-synced) scripts, sounds

