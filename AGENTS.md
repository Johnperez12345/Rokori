# AGENTS.md

See **PLAN.md** for milestone status — continue from the first unchecked item.

## Architecture
- `db/schema.ts` — Drizzle schema (source of truth). Change it, then `npx drizzle-kit generate --name <verb_thing>`. Never edit applied migrations.
- `netlify/database/migrations/` — generated + one custom seed migration.
- `server/index.ts` — Node http server (API + static `dist/`), runs migrations on boot. `netlify/functions/api.mts` — single router for all `/api/*` routes (name kept from the original Netlify layout) (URLPattern table). Bearer-token sessions (SHA-256 hashed tokens in `sessions`).
- `netlify/lib/servers.ts` — live game servers ("rooms") kept **in memory** (single Node instance, as on Render): join/auto-join, position + chat sync, 20s idle timeout. Where a player is playing (`currentGame.serverId`) comes from here, not from `users.current_game_id`. The 3D page never talks to the API: it posts `{pos}`/`{say}` to the app (`app/play/[id].tsx`), which relays to `/api/servers/:id/sync` ~3x/s and feeds the answer back through `window.setPlayers` / `window.addChat`.
- `src/badges.tsx` — polls `GET /api/badges` (unread chats, friend requests, notifications) for the small blue badges.
- `netlify/lib/auth.ts` — username/password validation, scrypt hashing, age calc.
- `app/` (to be created) — expo-router screens. `main` in package.json is `expo-router/entry`, so `app/` must exist for the web export to build.

## Conventions / decisions
- Original branding only: name "Rokori" (one APP_NAME constant), original logo. Do not copy another platform's name, wordmark or exact UI.
- Theme: bg #121214, cards #232527, blue #335FFF dots, green #2DBE6C online/primary, 12–16px radii, 16px padding.
- Seed accounts (`is_seed`) cannot log in; they auto-accept friend requests and send canned chat replies.
- New signups are onboarded with 10 friends, a pending request, notifications and chats. Under-13 accounts get `chat_enabled = false`.
- Currency is "Kori" (`users.coins`).

- `src/Tap.tsx` — drop-in `Pressable` with a press animation; import it instead of react-native's Pressable (`noAnim` for backdrops).
- `src/GameChat.tsx` — friends chat panel drawn over the game (WebView page sends `nav:/chat`, `app/play/[id].tsx` opens it instead of navigating away).
- `src/orientation.ts` (web no-op) / `src/orientation.native.ts` — landscape lock while playing; `expo-screen-orientation` is installed by the GitHub Action, not listed in package.json.
- Web (browser) never joins a server: `app/play/[id].tsx` shows the "Install Rokori to play" screen (`APK_URL` in `src/config.ts`).
- Studio worlds (v2, Roblox-style): JSON `{v:2, env:{sky,br,fog,gr,ws,jp}, scripts:[{n,code,on}], parts:[{t,n,x,y,z,w,h,d,r,c,m,a,cc,ct,bp,cv,s:[{n,code,on}]}]}`. `t` is solid|lava|bounce|spawn|checkpoint|coin|finish (x,y,z = box center); n=Name, r=Rotation Y deg, m=Material, a=Transparency, cc=CanCollide, ct=CanTouch, bp=bounce power, cv=coin value, s=scripts inside the part; `scripts` = global scripts (ServerScriptService); `env` = Lighting (sky, br brightness, fog), Workspace gravity (gr), StarterPlayer (ws WalkSpeed, jp JumpPower). v1 worlds (no n/m/a/...) still load with defaults. `cleanWorld()` in `api.mts` validates it (max 300 parts, 6 scripts/part, 10 global, 3000 chars/script); keep it in sync with `public/studio.html` (`normPart`) and `setWorld()` in `public/game3d.html`. Public game lists must filter `games.published = true`.
- `public/rokoscript.js` — RokoScript, the Lua-style sandboxed language (own lexer/parser/interpreter, generators for `wait`, step budget per frame so `while true do end` can't freeze the game). Shared by `studio.html` (Check button) and `game3d.html` (runs scripts). The host only exposes `part`, `player`, `find`, `say`, `kill`, `teleport`, `give`, `wait`, `math`. Never `eval`/`new Function` user code. Scripts run on each player's device (not synced between players). `app/play/[id].tsx` passes `debug:true` only when testing, so script errors show on screen only for the creator.
- Collision for rotated parts uses the axis-aligned box of the rotated footprint; touch events (lava, coins, Touched) use the exact rotated box.
