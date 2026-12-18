# Charts propios

Contrato de contenido del engine: JSON al estilo FNF (clásico / Psych / v2) y paquetes externos validados por Rust. Compatibilidad: [compatibilidad.md](compatibilidad.md).

En el cliente de referencia (`web/`): **Usar mi propio chart y audio** → elige un `.json` y (opcional) un audio `.ogg`/`.mp3`. Sin audio, el juego genera una base rítmica.

## Crear chart desde MP3 (determinista)

También puedes subir solo el audio: **Crear chart desde MP3** llama a `generarChartDesdePcm` / `generarChartDesdeBuffer` (`web/motor/charteo.js`).

Misma entrada + mismas opciones ⇒ mismo JSON. Pasos:

1. Energía RMS por hop (ventana fija).
2. BPM por autocorrelación en 70–180.
3. Onsets por picos del flujo de energía.
4. Cuantización al grid (subdivision 1/4 de beat por defecto).
5. Carriles por bandas de frecuencia (deterministas).
6. Call/response rival → jugador cada 8 beats.
7. Densidades `easy` / `normal` / `hard`.

Luego **Editar** abre el editor táctil (`web/vista/editor.js`) y **Guardar en biblioteca** guarda chart + audio en IndexedDB (`web/biblioteca.js`) solo en este dispositivo.

## Formatos

Formatos que entienden el cliente (`web/motor/chart.js`) y el núcleo Rust (`fnf-motor`):

- **FNF clásico / Psych Engine:** `{"song": {"bpm", "speed", "notes": [{"mustHitSection", "sectionNotes": [[t, dir, largo]]}]}}`.
  Las direcciones 0–3 son del lado que marca `mustHitSection`; 4–7 del otro lado. Tú juegas las notas del jugador.
- **v2 (FNF 0.8+):** `{"version":"2.0.0","bpm":120,"scrollSpeed":1.2,"notes":{"easy":[…],"normal":[{"t":1000,"d":0,"l":0}],"hard":[…]}}`.
  `d` 0–3 = jugador, 4–7 = rival. Así son las canciones de `web/canciones/`.

Tiempos en ms. Las canciones de demo se generan con `npm run canciones` (`tools/generar_canciones.mjs`).
No subas charts ni audio con derechos de autor al repositorio.

Para validar un paquete externo (manifest + chart + audio) en Rust, ver [motor-rust.md](motor-rust.md).
