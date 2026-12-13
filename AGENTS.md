# AGENTS.md

See **PLAN.md** for milestone status — continue from the first unchecked item.

## Architecture
- `db/schema.ts` — Drizzle schema (source of truth). Change it, then `npx drizzle-kit generate --name <verb_thing>`. Never edit applied migrations.
- `netlify/database/migrations/` — generated + one custom seed migration.
- `server/index.ts` — Node http server (API + static `dist/`), runs migrations on boot. `netlify/functions/api.mts` — single router for all `/api/*` routes (name kept from the original Netlify layout) (URLPattern table). Bearer-token sessions (SHA-256 hashed tokens in `sessions`).
- `netlify/lib/auth.ts` — username/password validation, scrypt hashing, age calc.
- `app/` (to be created) — expo-router screens. `main` in package.json is `expo-router/entry`, so `app/` must exist for the web export to build.

## Conventions / decisions
- Original branding only: name "Rokori" (one APP_NAME constant), original logo. Do not copy another platform's name, wordmark or exact UI.
- Theme: bg #121214, cards #232527, blue #335FFF dots, green #2DBE6C online/primary, 12–16px radii, 16px padding.
- Seed accounts (`is_seed`) cannot log in; they auto-accept friend requests and send canned chat replies.
- New signups are onboarded with 10 friends, a pending request, notifications and chats. Under-13 accounts get `chat_enabled = false`.
- Currency is "Kori" (`users.coins`).
