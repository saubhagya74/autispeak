# Cline handoff

## Project
AutiSpeak is an offline-first AAC app for people who choose pictograms to communicate. It supports
English and Nepali. Preserve the core promise: the app helps express the user's own selections and
never speaks generated text automatically.

The personal repository is `saubhagya74/autispeak`. Fork that repository for independent work.
Do not open work against a separate friend's repository.

## Structure and conventions
- `app/`: Expo / React Native. Read `app/AGENTS.md` before changing app code.
- `backend/`: NestJS API. Local mode uses SQLite (`DB_PATH`); hosted mode uses PostgreSQL (`DATABASE_URL`).
- `devtools/`: remote testing and development control.
- Pages in `app/src/pages/<name>/` use `.page.tsx`, `.logic.ts`, and `.styles.ts` separation.
- Keep all user-facing strings in both language dictionaries in `app/src/core/i18n.ts`.
- Preserve offline local SQLite phrases, device preferences, deterministic sentence templates, and phone TTS.

## Backend and hosted deployment
The API uses anonymous device JWTs and exposes health, device registration, message generation,
profile, saved phrases, guardian sharing, text-to-speech, quotas, budget tracking, and account
deletion. Do not remove authentication, consent checks, local fallback behavior, or existing
endpoints while changing persistence or hosting.

Vercel uses `backend/` as its project root and Node.js 24. A free Neon Postgres integration provides
the production `DATABASE_URL`; local Docker continues to use SQLite. The function entry point is
`backend/api/index.js`, with rewrites in `backend/vercel.json`. `backend/public/` is the intentionally
empty static output directory required by Vercel's Other framework; keep function code in `api/`
and do not expose `dist/` or the repository root as static output. Never put deployment credentials or
AI keys in the repository or mobile app. The hosted gateway is text-only; server TTS is optional and
the app must retain device speech fallback.

Verified production API base: `https://autispeak-api.vercel.app/api` (health: `/api/health`).
The app uses it by default; `EXPO_PUBLIC_API_BASE_URL` overrides the build-time default for local
development, and users can change/reset the URL in **Settings → Backend connection**. Production
health and English/Nepali message generation have been verified; saved phrases and guardian data
persist across deployments. Server TTS returns 503 by design, so speech must use the phone's
installed voice. No AI provider key belongs in the mobile app.

Keep the Nest packages on the 11.x CommonJS family: Nest 12's ESM-only exports conflict with the
CommonJS imports used by `@nestjs/throttler` in Vercel's Node runtime. Do not remove the throttler
guard to work around that module-format issue.

The mobile backend URL is editable from **Settings → Backend connection**, persisted securely, and
can be reset to the build-time default. Validate changes with `cd backend && npm test && npm run build`,
then `cd app && npm test && npx tsc --noEmit && npx expo lint`. Avoid changing unrelated generated pictograms,
native folders, or repository configuration.

On Vercel, startup intentionally fails if `DATABASE_URL` is missing rather than silently using an
ephemeral SQLite file. The online TTS endpoint may be disabled; user-triggered speech must still use
the phone's installed voice.

The optional Postgres integration test reads `AUTISPEAK_TEST_DATABASE_URL` and requires an unpooled
Postgres URL. It creates a uniquely named temporary schema, verifies that schema is active before
migrations, exercises auth/profile/phrases/message/quota/spend persistence, and drops only that schema.

## Working independently
Before edits, inspect the current branch and worktree for existing changes. Make focused changes,
run the relevant checks above, and report the branch and commit SHA. Never copy secrets from local
environment files, deployment dashboards, or chat into code, logs, or issues.
