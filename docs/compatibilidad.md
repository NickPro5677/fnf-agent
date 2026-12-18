# Compatibilidad con el ecosistema FNF

FNF-Agent no es un fork de Friday Night Funkin' ni de Psych Engine. Sí aspira a **hablar sus formatos y lenguajes de mods**, para que agentes y humanos muevan contenido entre mundos sin reescribir charts a mano.

## Formatos de chart (hoy)

El núcleo Rust y el cliente de referencia entienden:

| Formato | Origen típico | Estado |
|---|---|---|
| **FNF clásico / Psych** | `song.notes[].sectionNotes` + `mustHitSection` | Parseo → modelo interno |
| **FNF v2 (0.8+)** | `notes.easy|normal|hard` con `{ t, d, l }` | Formato nativo de las demos |
| **Paquete externo** | `manifest.json` / `song.json` + chart + audio | Validación en `fnf-motor` |

Detalle práctico: [charts.md](charts.md). Modelo interno del crate: [`motor/`](../motor/).

Tiempos siempre en **milisegundos de canción**. Direcciones: 0–3 jugador, 4–7 rival (convención v2 / mapeo desde secciones Psych).

## Lenguajes del ecosistema FNF

| Lenguaje | En FNF oficial / comunidad | En FNF-Agent |
|---|---|---|
| **Haxe** (+ OpenFL / Lime) | Juego oficial, muchos forks | Bridge / tooling futuro; no es el runtime del juez |
| **Lua** | Scripting de mods (Psych Engine y derivados) | Host objetivo para hooks de mod (Fase 3 del [roadmap](roadmap.md)) |
| **JSON** | Charts, metadata de canciones | Contrato primario de contenido |
| **C++ / nativo** | Extensiones / backends en algunos forks | Opcional vía FFI desde Rust si hace falta |
| **Rust** | Poco usado en FNF clásico | **Núcleo del engine** aquí |

## Qué significa “compatible”

Compatible **sí** implica:

- Importar un chart Psych/vanilla/v2 y obtener el mismo conjunto de notas internas (salvo diferencias documentadas).
- Exportar de vuelta a un JSON que un engine comunitario pueda cargar.
- Documentar divergencias (p. ej. eventos de cámara, character data, shaders) en lugar de fingir paridad total.

Compatible **no** implica:

- Ejecutar un `.lua` de Psych sin adaptador.
- Renderizar sprites/XML de FNF con el mismo pipeline OpenFL.
- Incluir o enlazar assets con copyright.

## Paquete canónico FNF-Agent

Estructura mínima (también en [`motor/README.md`](../motor/README.md)):

```text
mi-cancion/
├── manifest.json
├── chart.json
└── audio/
    └── tema.ogg
```

Los agentes deben leer y escribir este layout (o un export explícito a Psych/v2). El manifiesto lleva `offset_ms`, BPM, dificultades y rutas — validable sin UI.

## Política de assets

- Solo contenido original o con licencia clara (p. ej. CC0 de las demos).
- No subir charts/audio de FNF oficial al repositorio.
- Los bridges de compatibilidad operan sobre **datos que aporte el usuario** en su máquina.
