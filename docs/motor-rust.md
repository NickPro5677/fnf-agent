# Motor Rust (`motor/`) — núcleo del engine

El crate **`fnf-motor`** es el corazón del proyecto: sincronización musical, charteo, juicio y paquetes de canción en Rust. Es la **fuente de verdad** del contrato de ritmo; el cliente web y los agentes deben alinearse con él.

Visión global: [vision.md](vision.md) · Arquitectura: [arquitectura.md](arquitectura.md).

## Por qué existe

1. **Autoridad determinista** — mismo chart + mismos inputs → mismos juicios, en CI y en local.
2. **Canciones externas** — validar `manifest` + chart + audio + `offset_ms` sin canvas ni WebSocket.
3. **Base del engine v5+** — CLI, simulación headless, WASM, runtime nativo y hosts Lua/Haxe se apoyan aquí.

El juego jugable en el navegador (`web/`) es un **cliente de referencia**, no el dueño de las reglas.

## API a grandes rasgos

```text
chart::leer_chart / leer_chart_str     → Chart interno
sync::RelojMusical                     → t, beat, offset audio↔chart
sync::notas_en_ventana                 → lookahead (estilo protocolo v2)
juego::Juego                           → presionar / soltar / actualizar
externo::ManifestCancion               → song.json / manifest.json
externo::cargar_paquete(dir)           → valida disco + chart (+ audio)
```

Ventanas: **45 / 90 / 135 / 180** ms (Sick / Good / Bad / Miss).

Detalle del formato de chart: [charts.md](charts.md).  
Detalle del paquete externo: [motor/README.md](../motor/README.md).  
Compatibilidad FNF: [compatibilidad.md](compatibilidad.md).

## Ejemplo

```rust
use fnf_motor::externo::cargar_paquete;
use fnf_motor::juego::{Juego, OpcionesJuego};
use fnf_motor::sync::RelojMusical;

let informe = cargar_paquete("./mi-cancion")?;
let mut reloj = RelojMusical::nuevo(informe.chart.bpm).con_offset(informe.offset_ms);
let mut partida = Juego::nuevo(informe.chart, OpcionesJuego::default());
reloj.sincronizar_audio(1_050.0);
partida.actualizar(reloj.t());
```

## Pruebas

```sh
cd motor && cargo test
```

CI corre este job cuando cambia `motor/` (ver `.github/workflows/ci.yml`).

## Próximos pasos del crate

Ver [roadmap.md](roadmap.md) Fases 1–2: CLI `validate`/`simulate`, paridad con JS, trazas canónicas, superficie para agentes que **crean** charts.
