# Rokori

An original dark-themed game-platform app built with **React Native + Expo (TypeScript)**. It runs on iOS/Android via Expo Go and is exported to the web on Netlify. Accounts use **username + password only**; a synthetic `username@app.local` address is stored internally and never shown.

## Tech
- Expo SDK 58, expo-router, react-native-web
- Node server (`server/index.ts`) serving the API (`netlify/functions/api.mts`, at `/api/*`) and the web build (`dist/`)
- Postgres via `DATABASE_URL` with Drizzle ORM (`db/schema.ts`); migrations in `netlify/database/migrations` run automatically on server start

## Run locally
```bash
npm install
export DATABASE_URL=postgres://...   # any Postgres
npm run build:web && npm run serve   # web app + API on :8889
npm run ios / npm run android   # native via Expo (point the API base URL at your deployed site)
```

## Roadmap
Backend, auth screens, Home and tabs are done. Remaining screens (drawer, search, charts, game detail, notifications, chat, add friends) are listed in `PLAN.md`.

For native builds set `EXPO_PUBLIC_API_URL=https://<your-service>.onrender.com`.

## Deploy on Render
New → Blueprint → pick this repo (uses `render.yaml`). Then set the GitHub Actions variable `API_URL` to the Render URL and run the **Build APK** workflow.

## 3D game
`public/game3d.html` is the playable 3D world (three.js loaded from jsDelivr). Game > Play opens it. Native builds need `EXPO_PUBLIC_API_URL` so the WebView can load it from your server.
