# devtools: dev remote control

A local proxy that lets a developer or an AI agent drive and inspect the running app over plain HTTP, instead of
reading screenshots. The app connects to this server over WebSocket from its **Developer** page; you send commands
to the server, it forwards them to the app, waits for the result and returns it.

```
agent / curl / cli.mjs ──HTTP──▶ server.mjs (:8787) ──WebSocket /ws──▶ app (src/core/dev/*)
                       ◀─JSON──                    ◀─hello/log/event/result──
```

## Run

```bash
cd devtools
npm install          # once (Node 22+, only dependency: ws)
npm start            # PORT=8787 HOST=0.0.0.0 by default
```

In the app: **Settings → Developer tools** (also linked from About), check the address and press **Connect**.

| Device | Address in the app |
| --- | --- |
| Android emulator | `ws://10.0.2.2:8787/ws` (default; 10.0.2.2 is the host computer) |
| Phone over USB | run `adb reverse tcp:8787 tcp:8787`, then use `ws://localhost:8787/ws` |
| Phone on the same Wi-Fi | `ws://<computer LAN IP>:8787/ws` |

Turn on **Connect when the app opens** to reconnect on every launch. Builds made with
`EXPO_PUBLIC_DEV_SERVER_URL=ws://…` use that address and auto-connect by default. Release Android builds block
`ws://` unless cleartext traffic is allowed (`usesCleartextTraffic`, e.g. via `expo-build-properties`).

Everything the server receives is printed (colourised) and appended to `devtools/logs/<date>.jsonl` (gitignored).

## CLI

```bash
node devtools/cli.mjs clients
node devtools/cli.mjs dev.list
node devtools/cli.mjs nav.go '{"route":"Settings"}'
node devtools/cli.mjs ui.press '{"id":"make-sentence"}'
node devtools/cli.mjs batch '[{"action":"board.addCard","args":{"id":"i"}},{"action":"board.makeSentence","delayMs":500},{"action":"dev.state"}]'
node devtools/cli.mjs logs --level warn --limit 50
node devtools/cli.mjs tail                      # follow logs + events
```

Options: `--client <id|app>` (default: the most recently connected app), `--timeout <ms>` (default 15000).
Set `DEV_SERVER` (default `http://localhost:8787`) to reach another server. Exit code is 1 when a command fails.

## HTTP API

| Endpoint | Description |
| --- | --- |
| `GET /clients` | Connected apps: `id`, `app`, `version`, `platform`, `model`, `route`, `connectedAt`, `latest` |
| `POST /cmd` | `{action, args?, client?, timeoutMs?}` → `{client, id, action, ok, data \| error, ms}`; **504** on timeout, 503 when no app, 404 unknown client |
| `POST /batch` | `{steps: [{action, args?, delayMs?, timeoutMs?}], client?}` runs in order, stops at the first failure → `{ok, completed, results}` (`delayMs` waits after the step) |
| `GET /logs` | `?since=<ts>&level=<min level>&tag=&client=&limit=200` → `{logs, total, now}` |
| `GET /events` | `?since=<ts>&kind=ui\|nav\|cmd\|alert\|error&limit=200` → `{events, total, now}` |
| `GET /health` | Server status |

## WebSocket protocol (`/ws`)

App → server:

- `{type:'hello', app, name, version, platform, osVersion, model, brand, isDevice, dev, route}` on connect
- `{type:'log', ts, level, tag, msg, data?}` for every app log (tokens/secrets are redacted in the app)
- `{type:'event', ts, kind, ...}`: `ui` (press/longPress/input, `source: touch|dev`), `nav` (route change), `cmd`, `alert`, `error`
- `{type:'result', id, ok, data | error, ms}` for every command
- `{type:'pong'}` answering `{type:'ping'}`

Server → app: `{type:'cmd', id, action, args}`.

## Actions

Built-in (every page):

| Action | Args | Result |
| --- | --- | --- |
| `dev.ping` | | `{pong, ts}` |
| `dev.list` | | current route, routes, all actions (with args/description), all mounted controls (`id, kind, label, enabled, value`) |
| `dev.state` | | route + `getState()` of every mounted page + pending alert |
| `dev.logs` | `{limit?, level?, tag?, since?}` | recent app logs (ring buffer of 500) |
| `dev.record` | `{on: boolean}` | start recording every log, UI event, navigation and command result; `{on:false}` returns the full trace |
| `dev.record.get` | | trace so far without stopping |
| `dev.wait` | `{ms}` | sleep inside the app |
| `dev.waitFor` | `{route?, control?, timeoutMs?}` | wait until a route is shown / a control is mounted |
| `nav.go` | `{route, params?}` | navigate (route names are case-insensitive) |
| `nav.back` / `nav.route` | | go back / current route + params |
| `ui.press` / `ui.longPress` | `{id}` | press a control by dev id (same as its `testID`) |
| `ui.input` | `{id, text}` | type into an input |
| `ui.alert` | `{button?: text \| index}` | answer an alert opened by a command (alerts opened by commands are held, not shown) |

Unknown actions fail with the list of valid ones. Page actions exist only while the page is mounted, so `nav.go`
first. Use `dev.list` for the live list.

<!-- app-actions -->
### AutiSpeak page actions

| Page | Actions |
| --- | --- |
| app (always) | `settings.get`, `settings.set {key, value}` (keys of Preferences, type-checked), `settings.reset`, `speech.stop`, `speech.state`, `network.state` |
| Board | `board.addCard {id}`, `board.removeAt {index}`, `board.move {index, direction: -1\|1}`, `board.clear`, `board.makeSentence`, `board.category {id}`, `board.search {query}`, `board.toggleFavorites`, `board.toggleFavorite {id}`, `board.cards {category?}` |
| Review | `review.accept`, `review.reject`, `review.useSimple`, `review.useAlternative`, `review.edit {source?: ai\|simple\|final, text?}`, `review.setDraft {text}`, `review.finishEdit`, `review.cancelEdit`, `review.retry`, `review.speak`, `review.show`, `review.save`, `review.sendGuardian` (alert), `review.back`, `review.startOver`, `review.adjust` |
| Show | `show.speak`, `show.close` |
| Phrases | `phrases.add {text?}`, `phrases.setDraft {text}`, `phrases.speak {id?\|index?}`, `phrases.show {id?\|index?}`, `phrases.remove {id?\|index?}` (alert), `phrases.sync` |
| MyCards | `myCards.takePhoto`, `myCards.choosePhoto`, `myCards.setPhoto {uri}`, `myCards.setLabel {text}`, `myCards.setCategory {id}`, `myCards.add`, `myCards.remove {id}` (alert), `myCards.reload` |
| Settings | `settings.tryVoice`, `settings.openGuardian`, `settings.openAbout`, `settings.openDeveloper`, `settings.redoOnboarding`, `settings.deleteAll` (alert, wipes data) |
| Guardian | `guardian.create`, `guardian.revoke` (alert), `guardian.openView` |
| GuardianView | `guardianView.setCode {code}`, `guardianView.load {code?}` |
| About | `about.openArasaac`, `about.openLicense`, `about.openDeveloper` |
| Onboarding | `onboarding.next`, `onboarding.back`, `onboarding.skip`, `onboarding.finish`, `onboarding.tryVoice` |
| Developer | `developer.setUrl {url}`, `developer.connect {url?}`, `developer.disconnect`, `developer.toggleAutoConnect {on?}`, `developer.clearLogs`, `developer.deviceInfo`, `developer.setApiUrl {url}`, `developer.resetApiUrl`, `developer.testApi` |

Control ids follow the pattern `card-<id>`, `category-<id>`, `strip-remove-<n>`, `<option-group>-<value>` (e.g.
`theme-calmDark`, `language-ne`), `make-sentence`, `review-accept`, `delete-all`… — `dev.list` shows them all.
<!-- /app-actions -->

## Example: an agent test

```bash
node devtools/cli.mjs batch '[
  {"action":"dev.record","args":{"on":true}},
  {"action":"nav.go","args":{"route":"Board"}},
  {"action":"board.addCard","args":{"id":"i"}},
  {"action":"board.addCard","args":{"id":"want"}},
  {"action":"board.makeSentence"},
  {"action":"dev.waitFor","args":{"route":"Review"}},
  {"action":"dev.state"},
  {"action":"dev.record","args":{"on":false}}
]'
```

## Test

```bash
cd devtools && npm test   # spawns the server, connects a fake app, checks /cmd, /batch, /logs, /events
```
