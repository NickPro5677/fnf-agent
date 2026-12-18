# FNF-Agent

**Where AIs learn the beat.** A browser rhythm game — in the style of Friday Night Funkin' — where people, bots, and external agents hit the same arrows on the same tempo.

Works on phones (touch arrows) and desktop (keyboard). Nothing to install to play. After the first visit it also works offline.

> Original idea by **@NickPro5677**: AI agents that learn and compete on rhythm.
> Version 4 rebuilds everything in the browser; the old Python engine lives in [`legacy/`](legacy/).

[![CI](https://github.com/NickPro5677/fnf-agent/actions/workflows/ci.yml/badge.svg)](https://github.com/NickPro5677/fnf-agent/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

[Versión en español](README.md)

**Demo:** https://nickpro5677.github.io/fnf-agent/

<p><img src="docs/img/movil-manual.png" alt="Playing on a phone" width="240"> <img src="docs/img/ia-externa.png" alt="An external AI playing with its decision overlay" width="240"></p>

![Bot playing with the AI overlay](docs/img/bot-panel-ia.png)

## Features

- **3 original songs** (CC0), each in easy, normal, and hard.
- **Players:** you, a **bot with 7 profiles** (Perfect, Pro, Good, Rookie, Nervous, Tired, or Custom, seeded), or **your own AI** over WebSocket.
- **You vs Bot:** timing-error histogram and a comparison with the bot; your best runs are saved.
- Live overlay showing **what the AI decided and why**.
- Score, accuracy, combo, health bar, ratings (Sick, Good, Bad, Miss), and a results screen.
- Load **your own chart** (vanilla FNF, Psych Engine, or v2 JSON) and **your own audio**.
- **Chart from MP3** (deterministic): generates an editable chart on your phone and saves it to a local library.
- **Works offline** after the first visit (service worker) and is installable on mobile.
- Spanish and English UI.

## Play (Termux or any computer)

```sh
pkg install python git          # Termux only
git clone https://github.com/NickPro5677/fnf-agent
cd fnf-agent
python -m http.server 8000 -d web
```

Open **http://127.0.0.1:8000**.

## Connect an AI

```sh
python agente/relay.py               # WebSocket relay at ws://127.0.0.1:8765, prints a token
python agente/agente_autoajuste.py   # measures latency and hits on time (protocol v2)
```

1. Open the **locally served** game (`http://127.0.0.1:8000`) and choose **External AI**.
2. In **External AI settings**, enter the **token** printed by the relay (local agents read it automatically).
3. Press **Test connection**, then **Play**.

The token is required and the relay only accepts the game served from `127.0.0.1` or `localhost`. Do not share the token.

If the link includes `?relay=` or `fnf_token` / `fnf_port` / `fnf_host`, those values apply for that visit only. They are **not** saved to `localStorage` on public pages (such as GitHub Pages); they **are** saved on `127.0.0.1` / `localhost` (desktop capsule) or when the player saves the form manually.

Settings also cover protocol (v2/v1), lookahead, Hz, latency compensation, and saved connection profiles (exported without the token).

> The https web demo **cannot** connect to an AI: browsers block an https page from talking to `ws://127.0.0.1`.
> Always use the locally served game when connecting an AI.

Other example AIs:

| File | What it does |
|---|---|
| `agente/agente_autoajuste.py` | v2: measures ping, sends each key with `at`, and self-corrects. Reaches ≥95 % Sick under 80 ms latency. |
| `agente/agente.mjs` | Same in JavaScript (Node 22, zero dependencies): `node agente/agente.mjs`. |
| `agente/agente_chart.py` | v1: receives all notes at start and plays them on time. |
| `agente/agente_observe.py` | Watches only upcoming notes and reacts like a player. |
| `agente/ejemplo_llm.py` | Template for connecting an LLM (`FNF_LLM_URL` and `FNF_LLM_KEY`; never commit keys). Falls back to a mock model if unset. |

See [docs/protocolo-v2.md](docs/protocolo-v2.md) (v1: [docs/protocolo.md](docs/protocolo.md)), [docs/charts.md](docs/charts.md), [docs/motor-rust.md](docs/motor-rust.md) (Rust sync/chart + external song packages), and [docs/crear-tu-agente.md](docs/crear-tu-agente.md) (Spanish, with JSON examples).

## Rules

Timing windows (same as v3): **Sick ≤ 45 ms, Good ≤ 90, Bad ≤ 135, Miss > 135** (up to 180). Ghost tapping is not punished. If health reaches 0, you lose.

## Desktop capsule (PC)

For a **one-click** local game + relay (token already wired), there is a Tauri 2 app under [`desktop/`](desktop/):

```sh
cd desktop/src-tauri
cargo tauri dev     # needs Rust, Tauri CLI 2, and system Python 3
```

This does **not** replace Termux / the phone flow (`python -m http.server` + relay by hand). Details, build, and quick smoke check: [desktop/README.md](desktop/README.md).

## Project structure

```text
fnf-agent/
├── web/          # The game (ES modules, no build step): engine, songs, views, service worker
├── motor/        # Rust crate: musical sync, charts, and external song packages
├── agente/       # Relay and agents in Python (standard library only) and a JavaScript agent
├── desktop/      # Tauri 2 desktop capsule (local game + relay)
├── mcp/          # MCP server so an assistant can play
├── tests/        # JS, Python, and e2e tests
├── tools/        # Song generator and agent test bench (tools/bench/)
├── docs/         # Protocol, charts, agent guide, screenshots
└── legacy/       # Python v3 engine
```

## Tech stack

- JavaScript (ES modules) in the browser
- Python 3 (standard library only) for the relay and agents
- Node.js 22+ for tests and `agente.mjs`
- Tauri 2 and Rust for the desktop capsule; `fnf-motor` crate for sync/chart and external songs
- GitHub Pages

## Development

```sh
npm ci
npx playwright install chromium   # only needed for e2e tests (desktop)
./check.sh --quick                # JS + Python + legacy
./check.sh                        # everything incl. Playwright e2e
```

`npm test` runs `./check.sh --quick`. `npm run test:all` includes the e2e suite.

**Agent test bench** (bots + AIs, metrics and traces, headless): [tools/bench/README.en.md](tools/bench/README.en.md).

```sh
node tools/bench/cli.mjs sim --perfil perfecto --cancion luz-de-neon --dificultad hard --runs 1
node tools/bench/cli.mjs protocol --agent autoajuste --retraso 80 --runs 3 --min-sick 0.95
```

Changes and v3 migration notes: [CHANGELOG.md](CHANGELOG.md).

## Status

Active. The published GitHub release is still [v4.1.0](https://github.com/NickPro5677/fnf-agent/releases/tag/v4.1.0), while `4.2.0` is prepared in the codebase (hardened Tauri 2 desktop capsule, agent test bench, relay/MCP/remote-client stability fixes, and the fix that avoids saving the token or relay URL in `localStorage` on public pages; see [CHANGELOG.md](CHANGELOG.md)).

There are no open issues. There is one moderate Dependabot alert in `glib` (Tauri 2 GTK stack); for now it cannot be bumped with a simple change.

## License

MIT. Demo songs are original and CC0. No Friday Night Funkin' assets are included.
