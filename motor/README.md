# fnf-motor

Motor Rust **solo** de sincronización musical y charteo. No renderiza, no abre sockets y no sustituye el juego web: prepara la base para **canciones externas** (chart + audio + offset) con la misma lógica de juicio que `web/motor/`.

## Qué incluye

| Módulo | Rol |
|---|---|
| `chart` | Lee FNF v2 y clásico/Psych → modelo interno `{ t, lane, l, lado }` |
| `sync` | Reloj de canción, BPM↔ms, cuantización, offset audio↔chart, lookahead |
| `juego` | Sick/Good/Bad/Miss, holds, rival auto-hit, victoria/derrota |
| `externo` | Manifest `song.json` / `manifest.json`, validación y carga de paquetes |

Ventanas y puntuación: iguales que el motor JS/Python (`45 / 90 / 135 / 180` ms).

## Paquete de canción externa

Estructura mínima:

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

- El juego en el navegador sigue en `web/motor/` (JS).
- La cápsula Tauri (`desktop/`) es otra crate; este motor es independiente y se puede enlazar después.
- No subas charts ni audio con derechos de autor al repositorio (ver `docs/charts.md`).
