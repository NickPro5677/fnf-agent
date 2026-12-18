# Arquitectura del engine

Este documento describe la **arquitectura objetivo** (v5+) y cómo encaja el código **actual** (v4 + `fnf-motor` 0.1).

## Diagrama de capas (objetivo)

```text
┌─────────────────────────────────────────────────────────────────┐
│  Agentes / tools / MCP / benches                                 │
│  (crear · validar · jugar · comparar)                            │
└────────────────────────────┬────────────────────────────────────┘
                             │ protocolo JSON · CLI · FFI · WASM
┌────────────────────────────▼────────────────────────────────────┐
│  fnf-motor (Rust) — AUTORIDAD                                    │
│  chart │ sync │ juez │ paquetes │ simulación seed │ (futuro:     │
│         audio clock nativo · escena · scripting host)            │
└───────┬───────────────────────────────┬─────────────────────────┘
        │                               │
┌───────▼────────┐             ┌────────▼────────┐
│ Clientes       │             │ Bridges FNF     │
│ web/ · Tauri · │             │ Haxe tooling ·  │
│ runtime nativo │             │ Lua (Psych-like)│
└────────────────┘             └─────────────────┘
```

## Fronteras duras

1. **El juez no vive en la UI.** Cualquier ventana Sick/Good/Bad/Miss distinta del crate Rust es un bug.
2. **El reloj de canción es el reloj de verdad.** Los agentes sincronizan con tiempo de chart/audio (`t` en ms), no con wall-clock del proceso (salvo conversión explícita documentada).
3. **Los paquetes son el contrato de contenido.** `manifest` + chart + audio + `offset_ms` — validables sin abrir un canvas.
4. **Los agentes no mutan el núcleo en caliente.** Proponen artefactos (JSON, diffs); el engine los acepta o rechaza tras validación/simulación.

## Módulos del núcleo (hoy en `motor/`)

| Módulo | Responsabilidad |
|---|---|
| `chart` | Parseo FNF v2 y clásico/Psych → modelo interno `{ t, lane, l, lado }` |
| `sync` | `RelojMusical`, BPM↔ms, cuantización, offset audio↔chart, lookahead |
| `juego` | Juez, holds, rival auto-hit, victoria/derrota |
| `externo` | Manifest `song.json` / `manifest.json`, carga y validación de paquetes |
| `constantes` | Ventanas y puntuación alineadas con el cliente de referencia |

Detalle de API: [motor-rust.md](motor-rust.md) y [`motor/README.md`](../motor/README.md).

## Piezas satélite (v4, vigentes)

| Pieza | Rol durante la transición |
|---|---|
| `web/` | Cliente de referencia: UX, PWA, bots, carga de charts, charteo desde audio |
| `agente/relay.py` | Bridge WebSocket game ↔ agent (token, origen localhost) |
| `agente/*` | Agentes de ejemplo (autoajuste, chart, observe, LLM, JS) |
| `mcp/` | Herramientas MCP para asistentes |
| `tools/bench/` | Harness de métricas y trazas |
| `desktop/` | Empaqueta web + relay en un binario Tauri |
| `legacy/` | Motor Python v3 — solo histórico / regresiones |

Estas piezas **no** definen las reglas de juicio a largo plazo; deben converger hacia llamadas al núcleo Rust (nativo, FFI o WASM).

## Determinismo

Contrato mínimo:

- Entrada: chart canónico + secuencia de inputs con `t` de canción + semilla (si hay RNG).
- Salida: secuencia de juicios + score + vida + resultado, bit-a-bit estable entre corridas en la misma versión del crate.
- RNG del bot / generación de charts: siempre sembrable; nunca “hora del sistema” en el hot path de simulación.

## Protocolo de agentes

- **v2** (recomendado): capacidades, teclas con `at`, ping/pong, lookahead, espectador — [protocolo-v2.md](protocolo-v2.md).
- **v1**: compatibilidad — [protocolo.md](protocolo.md).

El protocolo es la fachada de **juego**. Las fachadas de **creación/validación** serán CLI/API del crate (`validar_paquete`, `simular`, `exportar_psych`, …), no mensajes ad hoc del canvas.

## Evolución sin romper

1. Congelar el contrato de ventanas y el modelo interno de nota.
2. Ir moviendo parsers / juez del JS hacia Rust (tests de paridad).
3. Exponer el crate por CLI y, después, WASM al cliente web.
4. Añadir host de scripting (Lua) y bridges Haxe **alrededor** del núcleo, no dentro del juez.
