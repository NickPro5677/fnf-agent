# FNF-Agent

**Motor de ritmo desde cero**, escrito en **Rust**, pensado para que **agentes de IA** creen, mejoren y validen mods al estilo de Friday Night Funkin' — con simulación **determinista**, juicios **reproducibles** y formatos **compatibles** con el ecosistema oficial y comunitario.

> Idea original de **@NickPro5677**: agentes que aprenden y compiten al ritmo.
> Esto ya no es “solo una app”: es la base de un **engine** propio. El cliente web jugable (v4) sigue vivo como referencia y banco de pruebas mientras el núcleo Rust crece.

[![CI](https://github.com/NickPro5677/fnf-agent/actions/workflows/ci.yml/badge.svg)](https://github.com/NickPro5677/fnf-agent/actions/workflows/ci.yml)
[![Licencia: MIT](https://img.shields.io/badge/licencia-MIT-blue.svg)](LICENSE)

[English version](README.en.md) · [Visión](docs/vision.md) · [Arquitectura](docs/arquitectura.md) · [Roadmap](docs/roadmap.md) · [Compatibilidad FNF](docs/compatibilidad.md)

**Demo de referencia (cliente web v4):** https://nickpro5677.github.io/fnf-agent/

<p><img src="docs/img/movil-manual.png" alt="Cliente de referencia en el teléfono" width="240"> <img src="docs/img/ia-externa.png" alt="Una IA externa tocando, con su panel de decisiones" width="240"></p>

![Bot con el panel de IA en la PC](docs/img/bot-panel-ia.png)

## Qué es este proyecto

FNF-Agent es un **motor de videojuego de ritmo** + un **entorno de agentes**:

| Capa | Rol |
|---|---|
| **Núcleo Rust (`motor/`)** | Autoridad: reloj musical, charts, juicio, paquetes de canción, simulación headless. Determinista. |
| **Agentes** | Crean charts, afinan offsets, proponen diffs de mods, juegan y miden precisión vía protocolo / MCP. |
| **Clientes** | Hoy: navegador (`web/`) y cápsula Tauri (`desktop/`). Mañana: runtime nativo del engine. |
| **Compatibilidad** | Charts JSON (clásico, Psych, v2), superficie de mods alineable con **Haxe** / **Lua** del ecosistema FNF. |

No incluye assets de Friday Night Funkin'. Las canciones de demo son originales (CC0).

## Principios de diseño

1. **Determinismo primero.** Misma semilla + mismo chart + mismo input → mismo resultado de juicio, en headless y en cliente.
2. **Rust como fuente de verdad.** El núcleo de tiempo, parseo y scoring vive en Rust; los frontends no inventan reglas distintas.
3. **Agentes como creadores, no solo jugadores.** El protocolo y el banco de pruebas existen para *modding asistido*: generar, validar, hill-climb y exportar paquetes.
4. **Precisión medible.** Ventanas Sick/Good/Bad/Miss fijas; trazas JSONL; benches con umbrales (`--min-sick`).
5. **Puente con el ecosistema FNF.** Import/export de charts oficiales y de engines comunitarios; caminos claros hacia scripting tipo Psych (Lua) y tooling Haxe sin atar el núcleo a OpenFL.

Detalle: [docs/vision.md](docs/vision.md).

## Estado actual (fundación → engine)

| Pieza | Estado |
|---|---|
| Crate `fnf-motor` (sync, chart, juez, paquetes externos) | **Activo** — ver [`motor/`](motor/) y [docs/motor-rust.md](docs/motor-rust.md) |
| Cliente web v4 (ES modules, PWA, bots, IA por WebSocket) | **Referencia / playground** — sigue jugable |
| Relay + agentes Python/JS + MCP | **Activo** — puente para agentes externos |
| Cápsula Tauri 2 | **Activo** — un clic: juego local + relay |
| Runtime nativo completo (render, audio, escena, scripting) | **En diseño** — roadmap v5+ |
| Pipeline de agentes para *crear* mods (no solo tocar) | **En diseño** — ver roadmap |

Release publicada: [v4.1.0](https://github.com/NickPro5677/fnf-agent/releases/tag/v4.1.0). El código apunta a `4.2.0` + el crate Rust `0.1.0` como semilla del engine.

## Stack de lenguajes

Pensado para convivir con motores FNF oficiales y comunitarios:

| Lenguaje | Uso en FNF-Agent |
|---|---|
| **Rust** | Núcleo del engine: sync, charts, juicio, simulación, futuros runtime y tools CLI |
| **Haxe** | Compatibilidad / bridges con el stack oficial (OpenFL/Lime) y forks comunitarios |
| **Lua** | Objetivo de scripting de mods estilo Psych Engine (hooks, eventos, HUD) |
| **JSON** | Charts (clásico · Psych · v2) y manifiestos de paquete de canción |
| **JavaScript / TypeScript** | Cliente de referencia, benches, MCP |
| **Python 3** | Relay, agentes de ejemplo, prototipos rápidos de IA |

Más detalle: [docs/compatibilidad.md](docs/compatibilidad.md).

## Arranque rápido

### Núcleo Rust

```sh
cd motor
cargo test
```

### Cliente de referencia (web)

```sh
python -m http.server 8000 -d web
# → http://127.0.0.1:8000
```

### Agente que toca (precisión)

```sh
python agente/relay.py                 # token en stdout / ~/.fnf-agent/token
python agente/agente_autoajuste.py     # ≥95 % Sick con ~80 ms de latencia
```

En el juego local: **IA externa** → pegar token → **Probar conexión** → **Jugar**.

Guía: [docs/crear-tu-agente.md](docs/crear-tu-agente.md). Protocolo: [docs/protocolo-v2.md](docs/protocolo-v2.md). Charts: [docs/charts.md](docs/charts.md).

### Banco de pruebas (headless / protocol)

```sh
node tools/bench/cli.mjs sim --perfil perfecto --cancion luz-de-neon --dificultad hard --runs 1
node tools/bench/cli.mjs protocol --agent autoajuste --retraso 80 --runs 3 --min-sick 0.95
```

Docs: [tools/bench/README.md](tools/bench/README.md).

### Cápsula de escritorio

```sh
cd desktop/src-tauri
cargo tauri dev    # Rust + Tauri CLI 2 + Python 3
```

[desktop/README.md](desktop/README.md).

## Estructura del repositorio

```text
fnf-agent/
├── motor/        # ★ Núcleo Rust del engine (sync, chart, juez, paquetes)
├── docs/         # Visión, arquitectura, roadmap, protocolo, charts
├── web/          # Cliente de referencia (v4) — playground y demo
├── agente/       # Relay + agentes de ejemplo (Python / JS)
├── desktop/      # Cápsula Tauri 2 (sirve web/ + relay)
├── mcp/          # Servidor MCP para asistentes
├── tools/        # Generadores, benches de agentes
├── tests/        # Pruebas JS / Python / e2e
└── legacy/       # Motor Python v3 (histórico)
```

## Para contribuidores

```sh
npm ci
npx playwright install chromium   # solo e2e
./check.sh --quick                # JS + Python + legacy
./check.sh                        # + e2e
cd motor && cargo test            # núcleo Rust
```

`npm test` → `./check.sh --quick`. Cambios: [CHANGELOG.md](CHANGELOG.md).

## Reglas de juicio (contrato del engine)

Ventanas fijas (alineadas entre Rust, JS y Python legacy):

**Sick ≤ 45 ms · Good ≤ 90 · Bad ≤ 135 · Miss > 135** (hasta 180).

Ghost tapping no castiga. Vida a 0 → derrota. Cualquier cliente o agente debe respetar este contrato; el crate Rust es la referencia.

## Licencia

MIT. Canciones de demo: originales, CC0. **No** se incluyen materiales de Friday Night Funkin'.
