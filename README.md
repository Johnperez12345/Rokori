# Rokori

An original dark-themed game-platform app built with **React Native + Expo (TypeScript)**. It runs on iOS/Android via Expo Go and is exported to the web on Netlify. Accounts use **username + password only**; a synthetic `username@app.local` address is stored internally and never shown.

## Tech
- Expo SDK 58, expo-router, react-native-web
- Netlify Functions (`netlify/functions/api.mts`, served at `/api/*`)
- Netlify Database (Postgres) with Drizzle ORM (`db/schema.ts`, migrations in `netlify/database/migrations`)

## Run locally
```bash
npm install
netlify dev --port 8889     # web app + API with local database emulation
npm run ios / npm run android   # native via Expo (point the API base URL at your deployed site)
```

## Roadmap
Backend, auth screens, Home and tabs are done. Remaining screens (drawer, search, charts, game detail, notifications, chat, add friends) are listed in `PLAN.md`.

For native builds set `EXPO_PUBLIC_API_URL=https://<your-site>.netlify.app`.
