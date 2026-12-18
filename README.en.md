# FNF-Agent

A **from-scratch rhythm game engine** in **Rust**, built so **AI agents** can create, improve, and validate Friday Night Funkin'–style mods — with **deterministic** simulation, **reproducible** judging, and formats **compatible** with the official and community FNF ecosystem.

> Original idea by **@NickPro5677**: agents that learn and compete on the beat.
> This is no longer “just an app”: it is the foundation of a **dedicated engine**. The playable web client (v4) remains as a reference and test bed while the Rust core grows.

[![CI](https://github.com/NickPro5677/fnf-agent/actions/workflows/ci.yml/badge.svg)](https://github.com/NickPro5677/fnf-agent/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

[Versión en español](README.md) · [Vision](docs/vision.md) · [Architecture](docs/arquitectura.md) · [Roadmap](docs/roadmap.md) · [FNF compatibility](docs/compatibilidad.md)

**Reference demo (web client v4):** https://nickpro5677.github.io/fnf-agent/

<p><img src="docs/img/movil-manual.png" alt="Reference client on a phone" width="240"> <img src="docs/img/ia-externa.png" alt="An external AI playing with its decision overlay" width="240"></p>

![Bot with the AI overlay on desktop](docs/img/bot-panel-ia.png)

## What this project is

FNF-Agent is a **rhythm game engine** plus an **agent environment**:

| Layer | Role |
|---|---|
| **Rust core (`motor/`)** | Authority: musical clock, charts, judging, song packages, headless simulation. Deterministic. |
| **Agents** | Author charts, tune offsets, propose mod diffs, play and measure precision via protocol / MCP. |
| **Clients** | Today: browser (`web/`) and Tauri capsule (`desktop/`). Tomorrow: native engine runtime. |
| **Compatibility** | JSON charts (vanilla, Psych, v2); mod surface alignable with **Haxe** / **Lua** in the FNF ecosystem. |

No Friday Night Funkin' assets are included. Demo songs are original (CC0).

## Design principles

1. **Determinism first.** Same seed + same chart + same input → same judgement result, headless and in-client.
2. **Rust as source of truth.** Timing, parsing, and scoring live in Rust; frontends must not invent divergent rules.
3. **Agents as creators, not only players.** Protocol and benches exist for *assisted modding*: generate, validate, hill-climb, export packages.
4. **Measurable precision.** Fixed Sick/Good/Bad/Miss windows; JSONL traces; benches with thresholds (`--min-sick`).
5. **Bridge to the FNF ecosystem.** Import/export for official and community charts; clear paths toward Psych-style Lua scripting and Haxe tooling without binding the core to OpenFL.

Details: [docs/vision.md](docs/vision.md).

## Current status (foundation → engine)

| Piece | Status |
|---|---|
| `fnf-motor` crate (sync, chart, judge, external packages) | **Active** — see [`motor/`](motor/) and [docs/motor-rust.md](docs/motor-rust.md) |
| Web client v4 (ES modules, PWA, bots, WebSocket AI) | **Reference / playground** — still playable |
| Relay + Python/JS agents + MCP | **Active** — bridge for external agents |
| Tauri 2 capsule | **Active** — one-click local game + relay |
| Full native runtime (render, audio, scene, scripting) | **In design** — roadmap v5+ |
| Agent pipeline to *author* mods (not only play) | **In design** — see roadmap |

Published release: [v4.1.0](https://github.com/NickPro5677/fnf-agent/releases/tag/v4.1.0). Tree targets `4.2.0` plus Rust crate `0.1.0` as the engine seed.

## Language stack

Meant to coexist with official and community FNF engines:

| Language | Role in FNF-Agent |
|---|---|
| **Rust** | Engine core: sync, charts, judging, simulation, future runtime and CLI tools |
| **Haxe** | Compatibility / bridges with the official stack (OpenFL/Lime) and community forks |
| **Lua** | Target for Psych-style mod scripting (hooks, events, HUD) |
| **JSON** | Charts (vanilla · Psych · v2) and song-package manifests |
| **JavaScript / TypeScript** | Reference client, benches, MCP |
| **Python 3** | Relay, sample agents, fast AI prototypes |

More: [docs/compatibilidad.md](docs/compatibilidad.md).

## Quick start

### Rust core

```sh
cd motor
cargo test
```

### Reference web client

```sh
python -m http.server 8000 -d web
# → http://127.0.0.1:8000
```

### Playing agent (precision)

```sh
python agente/relay.py
python agente/agente_autoajuste.py     # ≥95 % Sick under ~80 ms latency
```

In the local game: **External AI** → paste token → **Test connection** → **Play**.

Guide: [docs/crear-tu-agente.md](docs/crear-tu-agente.md) (Spanish). Protocol: [docs/protocolo-v2.md](docs/protocolo-v2.md). Charts: [docs/charts.md](docs/charts.md).

### Test bench

```sh
node tools/bench/cli.mjs sim --perfil perfecto --cancion luz-de-neon --dificultad hard --runs 1
node tools/bench/cli.mjs protocol --agent autoajuste --retraso 80 --runs 3 --min-sick 0.95
```

Docs: [tools/bench/README.en.md](tools/bench/README.en.md).

### Desktop capsule

```sh
cd desktop/src-tauri
cargo tauri dev    # Rust + Tauri CLI 2 + Python 3
```

[desktop/README.md](desktop/README.md).

## Repository layout

```text
fnf-agent/
├── motor/        # ★ Rust engine core (sync, chart, judge, packages)
├── docs/         # Vision, architecture, roadmap, protocol, charts
├── web/          # Reference client (v4) — playground and demo
├── agente/       # Relay + sample agents (Python / JS)
├── desktop/      # Tauri 2 capsule (serves web/ + relay)
├── mcp/          # MCP server for assistants
├── tools/        # Song generators, agent benches
└── tests/        # JS / Python / e2e tests
```

## Contributors

```sh
npm ci
npx playwright install chromium   # e2e only
./check.sh --quick                # JS + Python (+ Rust motor if cargo is available)
./check.sh                        # + e2e
cd motor && cargo test
```

`npm test` → `./check.sh --quick`. Changes: [CHANGELOG.md](CHANGELOG.md).

## Judging contract

Fixed windows (aligned between Rust and the JS reference client):

**Sick ≤ 45 ms · Good ≤ 90 · Bad ≤ 135 · Miss > 135** (up to 180).

Ghost tapping is not punished. Health at 0 → lose. Every client and agent must honor this contract; the Rust crate is the reference.

## License

MIT. Demo songs: original, CC0. **No** Friday Night Funkin' materials included.
