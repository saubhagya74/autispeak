# AutiSpeak — agent guide

AutiSpeak is an AAC (augmentative and alternative communication) app for autistic people.
Tagline: **"Your voice. Your choices. Your way."** — AutiSpeak doesn't decide what you want to say; it helps you say what you've already chosen.

This is an Expo SDK 58 / React Native mobile application. Prioritize mobile-first patterns, performance, accessibility and cross-platform compatibility.

## Expo has changed — do not trust your training data

Expo ships breaking changes every SDK release. APIs you remember are likely renamed, moved, or removed. Before writing any code that touches an Expo, EAS, or React Native API:

1. Read the major version of the `expo` package in `package.json`.
2. Fetch the matching versioned docs: `https://docs.expo.dev/versions/v<major>.0.0/`
3. For anything else, fetch https://docs.expo.dev/llms.txt — an index of all Expo docs with corrections to common LLM misconceptions. Follow its links to the specific page you need; never answer from memory.

## Commands

Use `bunx` instead of `npx` if the project uses bun (`bun.lock` present).

```bash
npx expo install <package>  # ALWAYS use instead of npm/yarn/pnpm/bun add — resolves SDK-compatible versions
npx expo start              # start the dev server
npx expo lint               # lint
npx tsc --noEmit            # typecheck
npx expo-doctor             # diagnose dependency and config issues
npx expo install --fix      # fix incompatible package versions
```

Run lint and typecheck before declaring any task done.

## Architecture (Angular-style) — follow this for every page

Every page lives in `src/pages/<name>/` and is split into three files, like an Angular component:

| File | Angular equivalent | Contains |
|------|--------------------|----------|
| `<name>.page.tsx` | `.component.html` | JSX only. Calls `use<Name>Logic()` and renders the returned `vm`. No state, effects or API calls. |
| `<name>.styles.ts` | `.component.css` | A module-level `createStyles(theme)` factory returning `StyleSheet.create(...)`, using theme tokens. Logic/page call `useStyles(createStyles)`. |
| `<name>.logic.ts` | `.component.ts` | A `use<Name>Logic()` hook: state, effects, permissions, service calls. Returns a view-model object. No JSX. |

- Shared, reusable UI goes in `src/shared/components/<name>/<name>.component.tsx` + `<name>.styles.ts`, exported from `src/shared/components/index.ts`.
- Device / data access goes in `src/services/*.service.ts` (like Angular services). Pages never talk to Expo modules for storage/db/crypto directly when a service exists.
- `src/core/` holds app-wide utilities: `theme.ts` (dynamic theme: `useTheme()`, `useStyles()`, calm light / calm dark / high contrast, text scale), `preferences.tsx` (`usePreferences()` context), `i18n.ts` (typed en + ne dictionary, `useT()`), `config.ts` (API base URL, voices, limits), logger, format.

## Navigation & Routing

- This project uses **React Navigation** (native stack) with an explicit route table, **not** Expo Router file-based routing.
- To add a page: create `src/pages/<name>/` (3 files), add the route name + menu entry in `src/app/app.menu.ts`, and register the component in `src/app/app.routes.ts`.
- Navigate with `useNavigation<NativeStackNavigationProp<RootStackParamList>>()` inside a logic hook.

## Building with EAS

Use EAS to build, sign, and submit the app in the cloud (`eas build`, `eas submit`) and to ship over-the-air updates (`eas update`) — no local Xcode or Android Studio required. Run EAS CLI as `bunx eas-cli <command>` in Bun projects, or `npx eas-cli@latest <command>` otherwise; substitute that for bare `eas` in docs examples.
Docs: https://docs.expo.dev/eas/index.md

## Rules

- If `ios/` and `android/` directories do not exist, they are generated (Continuous Native Generation). Never create or edit them by hand — configure native behavior in `app.json` and config plugins.
- Expo Go only includes its bundled native modules. After adding a library with native code, the app needs a development build: `npx expo run:ios|android` locally, or `eas build --profile development`.
- Prefer recommended Expo modules over third-party libraries, and check your available skills before adding dependencies. Docs: https://docs.expo.dev/versions/latest/index.md

## AutiSpeak specifics

- **Services** (`src/services/`): `database` (expo-sqlite: kv, custom_cards, phrases), `api` (typed backend client, device token in secure-store, 8 s timeout, `ApiError` kinds), `preferences`, `network` (`useIsOnline`, expo-network), `photo` (image picker + copy to document dir), `board`, `sentence` (offline deterministic en/ne template), `speech` (backend `/tts` via expo-audio, fallback expo-speech), `phrases` (SQLite is source of truth, `/phrases` sync), `guardian`, `account` (delete all data).
- **Board data**: `src/data/board.json` (cards with `en`/`ne` labels and an ARASAAC keyword). Pictograms are downloaded at build time with `node scripts/fetch-arasaac.mjs [--force]`, which writes `assets/pictograms/<cardId>.png` and `src/data/pictograms.generated.ts`. Re-run after adding cards.
- **UI strings**: never hard-code text; add keys to both `en` and `ne` in `src/core/i18n.ts`. Nepali must be natural Devanagari.
- **Design rules**: calm, low-stimulation colours from theme tokens only; touch targets ≥ 64 (`theme.touch`); every button has a text label (icons are optional glyphs, never icon-only); `accessibilityRole`/`accessibilityLabel` on every touchable; no flashing, autoplay or unnecessary animation; respect `reduceMotion`; keep card grid positions stable (motor planning).
- **Product rules**: never auto-speak — speech starts only from a user press, and AI text must be accepted first. Always offer the offline "Simple sentence". Nothing is sent to a guardian without an explicit, confirmed action. The AI receives only the selected words. Don't store message history by default.
- Pictograms: ARASAAC (Sergio Palao, Government of Aragón, CC BY-NC-SA 4.0) — keep the attribution on the About page.
