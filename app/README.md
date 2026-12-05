# AutiSpeak

**Your voice. Your choices. Your way.**

AutiSpeak is an AAC (augmentative and alternative communication) app for autistic people. It doesn't decide what you want to say — it helps you say what you've already chosen.

Built with Expo SDK 58, React Native and React Navigation (native stack), following the Angular-style page/logic/styles architecture described in [AGENTS.md](./AGENTS.md).

## Features

- **Board** – ~100 ARASAAC pictogram cards in categories (Quick words, Basic needs, Feelings, Sensory, Requests, Activities, People, Places, Boundaries) plus your own photo cards, favourites row and search. Tap to build a message strip; remove, move left/right or clear.
- **Review** – "Make sentence" asks the backend for an AI suggestion (optional) and always shows an offline *Simple sentence*. Accept, edit, use the alternative or reject. Gentle clarification questions.
- **Speak / Show** – neural voice via the backend `/tts` (falls back to on-device speech offline), Stop always visible; full-screen high-contrast *Show* mode.
- **Saved phrases** – stored on the phone (SQLite), synced with the backend when online.
- **My cards** – add photo cards from the camera or library.
- **Onboarding & Settings** – optional, skippable communication preferences: style, English/नेपाली, speak or show, speech rate, voice, text size, calm light/dark/high-contrast theme, reduce motion, AI on/off, delete all data.
- **Guardian updates** – consent-based share code; messages are only sent with an explicit, confirmed action. Guardians read updates by entering the code.
- **Offline** – board, simple sentences, saved phrases and device speech work without internet.

## Run

```bash
npm install
npx expo start          # dev server (native modules need a development build: npx expo run:android|ios)
npx tsc --noEmit        # typecheck
npx expo lint           # lint
npx expo-doctor         # dependency check
```

Requires Node 22.13+ (React Native 0.88).

## Backend

The default base URL is the verified hosted backend, `https://autispeak-api.vercel.app/api`. Set `EXPO_PUBLIC_API_BASE_URL` at build time to override it for local development (Android emulator: `http://10.0.2.2:3000/api`); users can also change it at runtime in **Settings → Backend connection**. The app registers an anonymous device token (`POST /auth/device`) and uses it for all calls.

The hosted backend currently has server TTS disabled. Speech remains user-triggered and falls back to the phone's installed voice; no AI provider key is needed or included in the app.

## Pictograms

Pictograms are downloaded at build time from the ARASAAC API:

```bash
node scripts/fetch-arasaac.mjs          # only missing images
node scripts/fetch-arasaac.mjs --force  # re-download all
```

This writes `assets/pictograms/<cardId>.png` (300 px) and `src/data/pictograms.generated.ts`. Cards are defined in `src/data/board.json`.

> Pictographic symbols: author **Sergio Palao**. Origin: **ARASAAC** (https://arasaac.org). License: **CC BY-NC-SA 4.0**. Owner: **Government of Aragón** (Spain).
