# Motor Rust (`motor/`)

Crate `fnf-motor`: sincronización musical y charteo en Rust, pensado para **preparar canciones externas** (paquetes con chart + audio + offset) sin depender del canvas ni del WebSocket.

## Por qué existe

El juego jugable sigue en el navegador (`web/motor/`). Este crate concentra la lógica de tiempo y charts en Rust para:

1. Validar paquetes externos antes de enchufarlos a la UI.
2. Simular partidas / juicios con las mismas ventanas que JS y Python 3.0.
3. Alinear audio y chart con un reloj (`offset_ms`) listo para cuando el cliente cargue canciones fuera de `web/canciones/`.

## API a grandes rasgos

```text
chart::leer_chart / leer_chart_str     → Chart interno
sync::RelojMusical                     → t, beat, offset audio↔chart
sync::notas_en_ventana                 → lookahead (estilo protocolo v2)
juego::Juego                           → presionar / soltar / actualizar
externo::ManifestCancion               → song.json / manifest.json
externo::cargar_paquete(dir)           → valida disco + chart (+ audio)
```

Detalle del formato de chart: [charts.md](charts.md).
Detalle del paquete externo: [motor/README.md](../motor/README.md).

## Pruebas

```sh
cd motor && cargo test
```

CI corre este job cuando cambia `motor/` (ver `.github/workflows/ci.yml`).
