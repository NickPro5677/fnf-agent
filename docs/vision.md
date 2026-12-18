# Visión: un motor de ritmo para agentes

FNF-Agent deja de definirse como “un juego en el navegador” y pasa a definirse como un **motor de videojuego de ritmo creado desde cero**, cuyo usuario primario no es solo el jugador humano: son **agentes** que construyen, afinan y demuestran mods al estilo Friday Night Funkin'.

## Ambición

Queremos un engine donde:

1. El **tiempo musical** y el **juicio** sean autoridad única, medible al milisegundo y **reproducible**.
2. Un agente pueda **importar** un chart (vanilla / Psych / v2), **simularlo headless**, **proponer mejoras** (offset, densidades, dificultades) y **exportar** un paquete válido.
3. El mismo núcleo sirva para **jugar**, **entrenar**, **evaluar** y **generar** contenido, sin reglas distintas según el frontend.
4. El stack hable el idioma del ecosistema FNF: **JSON de charts**, puente hacia **Haxe** (oficial / forks) y **Lua** (Psych-like), sin atar el núcleo a OpenFL.

## Por qué Rust

- Control fino de memoria y latencia en el hot path (reloj, juez, simulación).
- Tipado y tests que hacen del contrato de juicio un artefacto verificable.
- Un solo crate enlazable desde CLI, cápsula nativa, FFI hacia Haxe/Lua, o WASM para el cliente web.
- Base sólida para un runtime nativo futuro (audio, escena, input) sin reescribir la lógica de ritmo.

## Por qué agentes primero

El ritmo es un dominio donde la calidad se **mide**: desviación en ms, % Sick, densidad de notas, fairness entre dificultades. Eso encaja con pipelines de agentes:

| Modo | Qué hace el agente |
|---|---|
| **Jugar** | Protocolo v2 / MCP: toca con `at`, corrige latencia, deja traza. |
| **Validar** | Carga un paquete, corre simulación determinista, falla CI si rompe umbrales. |
| **Crear / mejorar** | Genera o edita charts, propone `offset_ms`, reescribe dificultades, exporta `manifest` + chart + audio. |
| **Comparar** | Bench `compare` / `replay` entre versiones de un mod o entre políticas de IA. |

La v4 ya demostró el modo **jugar**. El engine v5+ debe hacer primero clase los modos **validar** y **crear**.

## Qué no somos

- No somos un fork de Psych Engine ni un port de Newgrounds FNF.
- No redistribuimos assets, voz o charts con copyright de FNF.
- No competimos por “ser otro cliente Haxe”: competimos por **determinismo + agentes + núcleo Rust portable**.

## Norte (éxito)

Un contribuidor (humano o agente) puede:

```text
paquete/  →  fnf-motor valida  →  simulación seed=N  →  informe JSON
                                              ↓
                                    export Psych / v2
                                              ↓
                              agente propone diff de chart
                                              ↓
                                    re-simula y acepta/rechaza
```

…y un jugador abre el mismo paquete en el cliente de referencia o, más adelante, en el runtime nativo, con **el mismo** resultado de juicio.

## Documentos relacionados

- [Arquitectura](arquitectura.md) — capas y fronteras
- [Roadmap](roadmap.md) — fases concretas
- [Compatibilidad FNF](compatibilidad.md) — formatos y lenguajes
- [Motor Rust](motor-rust.md) — estado del crate hoy
- [Crear tu agente](crear-tu-agente.md) — agentes que tocan (puente actual)
