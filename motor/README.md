# fnf-motor

Núcleo Rust del **engine FNF-Agent**: sincronización musical, charteo, juicio y paquetes de canción. No renderiza y no abre sockets; es la **autoridad determinista** sobre el tiempo y el scoring.

El cliente web (`web/`) y la cápsula Tauri son frontends de referencia. La visión del proyecto: [docs/vision.md](../docs/vision.md).

## Módulos

| Módulo | Rol |
|---|---|
| `chart` | Lee FNF v2 y clásico/Psych → modelo interno `{ t, lane, l, lado }` |
| `sync` | Reloj de canción, BPM↔ms, cuantización, offset audio↔chart, lookahead |
| `juego` | Sick/Good/Bad/Miss, holds, rival auto-hit, victoria/derrota |
| `externo` | Manifest `song.json` / `manifest.json`, validación y carga de paquetes |

Ventanas y puntuación: **45 / 90 / 135 / 180** ms — contrato compartido con el resto del repo.

## Paquete de canción externa

```text
mi-cancion/
├── manifest.json   # o song.json
├── chart.json      # FNF v2 o clásico/Psych
└── audio/
    └── tema.ogg    # opcional (.ogg / .mp3 / .wav / .flac)
```

Ejemplo de `manifest.json`:

```json
{
  "version": 1,
  "meta": {
    "id": "mi-tema",
    "titulo": "Mi tema",
    "artista": "Yo",
    "licencia": "CC0-1.0",
    "bpm": 128
  },
  "chart": { "path": "chart.json" },
  "audio": { "path": "audio/tema.ogg" },
  "offset_ms": 0,
  "dificultad_default": "normal",
  "dificultades": ["easy", "normal", "hard"]
}
```

`offset_ms` positivo = el audio empieza **después** del chart (el reloj resta ese valor al tiempo del archivo).

## Uso

```sh
cd motor
cargo test
```

```rust
use fnf_motor::externo::cargar_paquete;
use fnf_motor::juego::{Juego, OpcionesJuego};
use fnf_motor::sync::RelojMusical;

let informe = cargar_paquete("./mi-cancion")?;
let mut reloj = RelojMusical::nuevo(informe.chart.bpm).con_offset(informe.offset_ms);
let mut partida = Juego::nuevo(informe.chart, OpcionesJuego::default());
reloj.sincronizar_audio(1_050.0); // ms del archivo de audio
partida.actualizar(reloj.t());
```

## Relación con el resto del repo

- Docs del crate en el monorepo: [docs/motor-rust.md](../docs/motor-rust.md).
- Compatibilidad de formatos FNF: [docs/compatibilidad.md](../docs/compatibilidad.md).
- Roadmap hacia runtime nativo + agentes creadores: [docs/roadmap.md](../docs/roadmap.md).
- No subas charts ni audio con derechos de autor (ver [docs/charts.md](../docs/charts.md)).

## Crate metadata

Versión actual: `0.1.0` (semilla del engine). Semver estricto del contrato de juicio a partir de la Fase 1 del roadmap.
