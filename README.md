# AutiSpeak

**Your voice. Your choices. Your way.**

AutiSpeak is an AAC (augmentative and alternative communication) app for autistic people.
The user picks pictograms. AutiSpeak then helps turn **exactly what they chose** into a clear sentence they can speak or show.

> AutiSpeak doesn't decide what you want to say. It helps you say what you've already chosen.

| Folder | What |
| --- | --- |
| `app/` | Expo / React Native app, using the `rn-angular-template` architecture |
| `backend/` | NestJS 11 API (Node 24, Postgres on Vercel or SQLite locally) |
| `devtools/` | WebSocket proxy that drives the app remotely for testing |
| `docker/android/` | Docker image that builds the Android APK (no local Android SDK needed) |
| `deploy/` | Optional Caddy HTTPS reverse proxy |
| `scripts/` | `build-apk.sh` (Linux/macOS) and `build-apk.ps1` (Windows) |

The full stack can run locally with Docker. For a hosted setup, the backend can use Vercel and Neon;
the mobile app keeps its offline board, saved phrases, templates and phone speech either way.

## Architecture

```
 App (Expo) ──HTTP(S)──► api  (NestJS :3000, Neon Postgres / SQLite volume)  ──► AI provider (OpenAI-compatible)
     │                    │  per-device + global daily limits      gpt-4o-mini        (sentences)
     │                    │  $10/month budget cap                  gpt-4o-mini-tts    (voice)
     │                    │                                        or Ollama (local, free)
     └──WebSocket──► devtools (:8787, dev profile)  ◄── curl / cli.mjs / AI agent
```

## Quick start (use Linux for developing, it's friendly)

Requirements: Docker Desktop (Windows/macOS) or Docker Engine + Compose plugin (Linux).

**Linux / macOS**
```bash
cp backend/.env.example backend/.env
sed -i.bak "s|^JWT_SECRET=.*|JWT_SECRET=$(openssl rand -hex 32)|" backend/.env
# put your key in backend/.env: AI_API_KEY=<your-openai-api-key>
docker compose up -d --build              # API on http://localhost:3000/api
curl http://localhost:3000/api/health
docker compose --profile dev up -d        # + devtools on :8787
docker compose logs -f api
```

**Windows (PowerShell)**
```powershell
Copy-Item backend\.env.example backend\.env
$s = -join ((1..64) | ForEach-Object { '{0:x}' -f (Get-Random -Max 16) })
(Get-Content backend\.env) -replace '^JWT_SECRET=.*', "JWT_SECRET=$s" | Set-Content backend\.env
# put your key in backend\.env: AI_API_KEY=<your-openai-api-key>
docker compose up -d --build
curl.exe http://localhost:3000/api/health
docker compose --profile dev up -d
```

Without an AI key the API still works: messages use the deterministic template and the app uses the phone's own voice.

### Free local AI (Ollama)
```bash
docker compose --profile local-ai up -d ollama
docker compose exec ollama ollama pull qwen2.5:3b
# in backend/.env: AI_BASE_URL=http://ollama:11434/v1  AI_API_KEY=ollama  AI_MODEL=qwen2.5:3b  TTS_MODEL=
docker compose up -d api
```

### HTTPS on a server
Point a domain at the server, set `DOMAIN=api.example.com` in `.env` (repo root), then
`docker compose --profile https up -d`. Caddy gets a Let's Encrypt certificate automatically.

## Hosted deployment (Vercel + Neon)
The backend can run as one Vercel Node.js 24 function with Neon Postgres. Set the Vercel project root
to `backend`, connect a free Neon Postgres integration, and ensure the integration injects
`DATABASE_URL` for the production environment. The backend selects Postgres whenever that variable
is present; local runs without it use the SQLite file configured by `DB_PATH`. Vercel startup fails
if `DATABASE_URL` is missing, rather than silently using ephemeral storage.

Vercel builds the NestJS app with `backend/vercel.json` and routes requests to the cached function
in `backend/api/index.js`; `backend/public/` is the required, intentionally empty static output.
Migrations use a Postgres advisory lock, and the serverless connection pool is limited to one
connection per instance. Keep `JWT_SECRET` and AI provider credentials in
Vercel's encrypted environment variables only; never put them in the mobile app or repository.
The verified API base URL is `https://autispeak-api.vercel.app/api`; its health endpoint is
`https://autispeak-api.vercel.app/api/health`.

The app uses the verified hosted API URL by default. Override it at build time with
`EXPO_PUBLIC_API_BASE_URL` for local development, or in **Settings → Backend connection** on-device.
The address is stored securely and can be reset to the hosted default. Server TTS is disabled on this
deployment, so the app uses the phone's installed speech voice; no AI provider key is shipped in the app.

## Configuration (`backend/.env`)
| Variable | Default | Meaning |
| --- | --- | --- |
| `JWT_SECRET` | – | 32+ random chars (required) |
| `DATABASE_URL` | unset | Optional Postgres connection string; when set, it takes precedence over SQLite |
| `DB_PATH` | `/data/autispeak.db` | Local SQLite file (Docker volume `api-data`) when `DATABASE_URL` is unset |
| `AI_BASE_URL` | `https://api.openai.com/v1` | Any OpenAI-compatible endpoint |
| `AI_API_KEY` | placeholder | Your key; placeholders count as "not set" |
| `AI_MODEL` | `gpt-4o-mini` | Sentence model |
| `TTS_MODEL` / `TTS_VOICE` | `gpt-4o-mini-tts` / `nova` | Empty `TTS_MODEL` = phone voice only |
| `MONTHLY_BUDGET_USD` | `10` | Hard monthly spend cap; above it AI and TTS fall back |
| `DAILY_AI_LIMIT` / `DAILY_TTS_LIMIT` | `60` / `200` | Per device per day |
| `GLOBAL_DAILY_AI_LIMIT` | `3000` | All devices per day |

Database migrations live in `backend/src/database/database.service.ts` and run automatically at start. PostgreSQL migrations are serialized with a database advisory lock; local development and Docker continue to use SQLite.

### Intent-preserving message engine
1. The app sends only the selected labels, style and language. Nothing from this call is stored.
2. The model must return strict JSON (`response_format: json_schema`): `suggested_message`, `alternative_message`,
   `source_selections`, `clarification_required`, `clarification_question`. Prompt: `backend/src/messages/prompt.ts`.
3. The API **validates** the response (schema, length, no links, no invented feelings, every selection still present);
   `source_selections` is always overwritten with what the user actually chose.
4. Anything suspicious, a content-filter hit, a timeout, an exhausted quota or budget → **deterministic template sentence**.
5. The user always accepts, edits or rejects the result. Nothing is spoken automatically.

### Limits (cost and safety)
| Layer | Limit |
| --- | --- |
| Per request | 300 output tokens; at most 12 selections of 40 chars; 8 s timeout |
| Per device per day | **60 AI** messages and **200 TTS** calls (HTTP 429 → template / phone voice) |
| Global per day | **3000 AI** calls |
| Money | **$10/month** tracked in the database (`spend` table) from real token usage; also set a $10 project budget at the provider |
| HTTP | 60 requests/min per IP; 16 KB bodies |

### Privacy
- Anonymous device tokens; no name, email or phone number.
- No message history. Only phrases the user explicitly saves are kept.
- Guardian updates only after the user creates a share code **and** presses send; they expire after 7 days.
- `DELETE /api/me` erases everything for the device. Logs never contain message text.

## API
Base URL: `http://<host>:3000/api`

| Method | Path | Notes |
| --- | --- | --- |
| GET | `/health` | Public. AI/voice status, budget, limits |
| POST | `/auth/device` | `{deviceId?}` → `{token, deviceId}` |
| POST | `/messages/generate` | `{selections[], style, language}` |
| POST | `/tts` | `{text, language, voice?, rate?}` → audio/mpeg (503 when off) |
| GET / PUT | `/profile` | Communication preferences |
| GET / POST / DELETE | `/phrases`, `/phrases/:id` | Saved phrases |
| POST / GET / DELETE | `/guardian/link` | Consent-based share code |
| POST | `/guardian/updates` | Sent only when the user explicitly chooses to |
| GET | `/guardian/:code/updates` | Guardian view. Public and throttled |
| DELETE | `/me` | Erases all data for the device |

## Development without Docker
```bash
cd backend && npm ci && npm test
cp .env.example .env   # set JWT_SECRET, DB_PATH=./autispeak.db, AI_API_KEY
npm run dev            # http://localhost:3000/api

cd app && npm ci && npm test && npx expo start
```

## Building the APK (Docker)
**Linux / macOS**
```bash
API_URL=http://192.168.1.50:3000/api scripts/build-apk.sh          # -> out/autispeak.apk
SIGNING_DIR=~/autispeak-signing API_URL=https://api.example.com/api scripts/build-apk.sh
```
**Windows (PowerShell)**
```powershell
$env:API_URL = "http://192.168.1.50:3000/api"; .\scripts\build-apk.ps1
```
`API_URL` is baked in as the default backend; it can be changed in the app later
(**Settings → Backend connection**). `SIGNING_DIR` holds a `*.keystore` and `credentials.env`
(`PASSWORD=…`, `KEY_ALIAS=…`); it is never committed. Without it the APK is debug-signed (fine for testing).
The build needs about 8 GB of RAM for Docker and ~15 GB of disk.

## Install (Android)
Download `autispeak.apk` from the [latest release](https://github.com/saubhagya74/autispeak/releases/latest), or
`adb install -r out/autispeak.apk`. The APK supports `arm64-v8a` (phones) and `x86_64` (emulators).

## Dev control (remote testing)
Every page registers its actions in a central dispatcher (`app/src/core/dev/dev-registry.ts`), so the app can be driven over a WebSocket.
```bash
docker compose --profile dev up -d devtools  # or: node devtools/server.mjs
# In the app: Settings → Developer tools → Connect (emulator default ws://10.0.2.2:8787/ws)
node devtools/cli.mjs dev.list
node devtools/cli.mjs board.addCard '{"id":"water"}'
node devtools/cli.mjs board.makeSentence && node devtools/cli.mjs dev.state
node devtools/cli.mjs developer.setApiUrl '{"url":"http://10.0.2.2:3000/api"}'
```
See `devtools/README.md` for the full action list.

## Credits
Pictograms are from **ARASAAC** (https://arasaac.org). Author: Sergio Palao. Property of the Government of Aragón (Spain). They are licensed **CC BY-NC-SA 4.0**, so AutiSpeak is non-commercial.
