# Roadmap del motor

Fases orientadas a convertir la fundación actual (`fnf-motor` + cliente web v4) en un **engine completo** con agentes creadores de mods. Sin calendarios: solo dependencias técnicas y entregables.

## Fase 0 — Fundamento (hecho / en curso)

- [x] Crate Rust `fnf-motor`: chart, sync, juez, paquetes externos
- [x] Cliente web de referencia con bots, IA por WebSocket, charts propios
- [x] Protocolo v2, relay con token, benches (`sim` / `protocol`)
- [x] Cápsula Tauri 2
- [x] Documentación de visión / arquitectura / compatibilidad (este ciclo)

## Fase 1 — Autoridad Rust

Objetivo: el crate es la **única** definición de juicio y parseo.

- CLI `fnf-motor` / `fnf-agent`: `validate`, `simulate`, `export`
- Tests de paridad JS ↔ Rust (mismas fixtures → mismos juicios)
- Simulación headless con semilla y traza canónica
- WASM opcional para que el cliente web llame al mismo juez

## Fase 2 — Agentes creadores

Objetivo: agentes que **escriben** mods, no solo los tocan.

- API estable de paquete (`manifest` + chart + audio + offset)
- Agentes de generación / reparación de charts (hill-climb sobre métricas)
- Diffs de chart revisables + re-simulación automática
- Extender MCP: `paquete_validar`, `chart_simular`, `chart_proponer`

## Fase 3 — Compatibilidad profunda con FNF

Objetivo: ida y vuelta con el ecosistema oficial y comunitario.

- Import/export robusto Psych / vanilla / v2 (round-trip documentado)
- Bridge de metadatos de dificultad y eventos
- Host **Lua** (Psych-like) para hooks de mod sin tocar el juez
- Tooling / bindings **Haxe** para interop con pipelines OpenFL existentes

## Fase 4 — Runtime nativo

Objetivo: el engine se juega sin depender del canvas web.

- Loop de audio + input nativo enlazado a `RelojMusical`
- Capa de presentación (2D) desacoplada del juez
- Cápsula desktop que embebe el runtime (no solo `web/`)
- Perfiles de rendimiento y determinismo bajo carga

## Fase 5 — Ecosistema

- Plantillas de mod + CI de validación para terceros
- Biblioteca de agentes de ejemplo (jugador, charteador, afinador de offset)
- Guías de contribución al núcleo vs. a bridges
- Versionado semver estricto del contrato de juicio

## Fuera de alcance (explícito)

- Redistribuir assets o charts con copyright de FNF / Newgrounds
- Sustituir Psych Engine como drop-in binario
- Prometer paridad pixel-perfect con renders Haxe/OpenFL
