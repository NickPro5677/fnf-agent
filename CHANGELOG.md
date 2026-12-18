# Cambios

## Unreleased

### Quitado
- **`legacy/`** (motor Python v3, visor PIL, bots Node antiguos): ya no aporta al entorno de ingeniería de modding ni al núcleo Rust. Las pruebas de paridad de juicio pasan a comparar `web/motor/constantes.js` con `motor/src/constantes.rs`.
- Scripts de capturas/FPS de marketing (`tools/capturas*.mjs`, `tools/fps.mjs`) e imágenes de docs no referenciadas (`escritorio-1920`, `resultados`).
- Dependencia CI de Pillow (solo la usaba `legacy/`).

### Cambiado
- **Reorientación del proyecto a motor de juego:** README (ES/EN), `package.json` y docs definen FNF-Agent como **engine de ritmo desde cero en Rust**, con agentes para crear/mejorar mods y compatibilidad con formatos/lenguajes del ecosistema FNF (Haxe/Lua/JSON). Nuevos: [docs/vision.md](docs/vision.md), [docs/arquitectura.md](docs/arquitectura.md), [docs/roadmap.md](docs/roadmap.md), [docs/compatibilidad.md](docs/compatibilidad.md). El cliente web v4 queda explícito como referencia/playground.

### Nuevo
- **Charteo desde MP3 (determinista):** `web/motor/charteo.js` genera charts FNF v2 a partir del audio (BPM, onsets, carriles por bandas). Misma entrada ⇒ mismo JSON. Editor táctil (`web/vista/editor.js`) y biblioteca local IndexedDB (`web/biblioteca.js`). Docs: [docs/charts.md](docs/charts.md).
- **Motor Rust `fnf-motor` (`motor/`):** crate dedicado a sincronización musical y charteo (parsers FNF v2 / clásico·Psych, reloj audio↔chart, juez sick/good/bad/miss) y a validar paquetes de **canciones externas** (`manifest.json` + chart + audio opcional). Docs: [docs/motor-rust.md](docs/motor-rust.md), [motor/README.md](motor/README.md). CI y Dependabot para `/motor`.

## 4.2.0 — 2026-12-03

### Seguridad
- **Cápsula Tauri 2 (`desktop/src-tauri/src/lib.rs`):** el relay recibe el token por la variable de entorno `FNF_TOKEN` en lugar de `--token` en `argv`, los logs de arranque ya no imprimen el token ni `fnf_token=...` en `stdout`, y las líneas reenviadas del relay redactan el secreto.
- Actualizada la dependencia transitiva `cookie` (`0.18.2` → `0.18.3`) en `desktop/src-tauri/Cargo.lock`.

### Corregido
- Un enlace con `?relay=` o `fnf_token` / `fnf_port` / `fnf_host` ya no guarda el relay ni el token en el navegador si la página es pública (GitHub Pages): valen solo en esa visita. Se guardan en `127.0.0.1`/`localhost` (cápsula) o cuando el jugador guarda el formulario.
- **`web/jugadores/remoto.js`:** `conectar()` reinicia `ultimoEnvio`, `ultimoPing`, `pings` y `cola` para que repetir canción reutilizando la misma instancia de `JugadorRemoto` vuelva a emitir `state` y `ping` de inmediato desde `t < 0`.
- **`mcp/fnf-mcp.js`:** gestión limpia de `onclose`/`onerror` (limpia `ws`, rechaza promesas pendientes y evita reconexiones concurrentes duplicadas) y resolución inmediata en `juego_latencia` al recibir `pong` (con timeout de 1500 ms).
- **`agente/relay.py`:** cola FIFO con `asyncio.Lock` por cliente para evitar llamadas concurrentes a `writer.drain()` y preservar el orden con `--retraso` (limpiando tareas al desconectar), y reenvío de copias de `ping`/`pong` a `spectator` para medir RTT real sin alterar el enrutamiento entre `game` y `agent`.
- **`tools/bench/trace.mjs`, `tools/bench/run-protocol.mjs` y `tests/e2e/servidor.mjs`:** clasificación clara de `dir` (`relay`/`game`/`agent`), fallo inmediato del spectator ante `error` tras `open` antes de `welcome`, emparejamiento de `rttSamples` sin colisiones de `id` entre juego y agente, puertos efímeros libres del SO (`puertoLibre()`) y detección rápida de fallo/timeout en `arrancarRelay()`.
- Caché del service worker renovada (`fnf-agent-v4.2.0-1`) para que los teléfonos reciban los cambios.

### Nuevo
- **Cápsula Tauri 2** en `desktop/`: sirve `web/` en `http://127.0.0.1`, arranca `agente/relay.py` con token/puerto y abre el WebView con ajustes de IA cableados (`fnf_token` / `fnf_port` / `fnf_host`). Python del sistema para el relay. Ver `desktop/README.md`.
- **Cápsula:** CSP estricta (WebView y HTTP local: solo origen propio y `127.0.0.1`/`localhost`), esquemas Tauri generados fuera del repo, `serde` directo quitado, y job de CI (`cargo check`, `cargo test`, smoke) solo si cambia `desktop/**`.
- Query params de cápsula leídos en `web/` (`camposDesdeQuery`); el flujo clásico con `python -m http.server` no cambia.
- **Banco de pruebas de agentes** (`tools/bench/`): CLI `sim` (bots vía `simular()`), `protocol` (relay + agente + Playwright),
  métricas/`summary.json`, `--trace` JSONL, `compare`/`replay`, umbral opcional `--min-sick`. Docs: `tools/bench/README.md`.
- Configuración de Dependabot (`.github/dependabot.yml`) con actualizaciones semanales para `npm`, `cargo` (`/desktop/src-tauri`) y `github-actions`, y `README.en.md` sincronizado con `README.md`.

## 4.1.0 — 2026-10-31

### Nuevo
- **Bot con 7 perfiles:** Perfecto, Pro, Bueno, Novato, Nervioso, Cansado y Personalizado. Error realista: colas largas,
  tendencia a adelantarse o atrasarse, peor en pasajes densos, cansancio y presión. Decide nota a nota con una **semilla** (en el menú).
- Gráfica de errores en vivo, marcas de lo que el bot piensa tocar, **histograma** en resultados y **Tú vs Bot** con tus mejores partidas.
- **Protocolo v2** (compatible con v1): saludo con capacidades, teclas con `at`, ping/pong con compensación de latencia,
  `state` con todas las notas del lookahead y rol **espectador**. Ver `docs/protocolo-v2.md`.
- **Ajustes de IA externa:** host, puerto, token, protocolo, lookahead/Hz, compensación, **Probar conexión**,
  perfiles guardados (exportar/importar, sin el token) y registro en vivo.
- Agentes nuevos: `agente_autoajuste.py` (≥95 % Sick con 80 ms de latencia) y `agente.mjs` (JavaScript sin dependencias).
  `agente_observe.py`, `ejemplo_llm.py` y el MCP (`juego_latencia`, `juego_tecla` con `at`) pasan a v2.

### Cambiado
- **El relay exige token.** Lo genera al arrancar, lo muestra en Termux y lo guarda en `~/.fnf-agent/token`
  (los agentes lo leen solos). Solo acepta páginas de `127.0.0.1`/`localhost` (`--origen` para añadir otras).
  `agente_chart.py` (v1) funciona igual, pero el juego necesita el token en Ajustes.
- "Bot humanizado" pasa a ser el perfil Novato.

- La demo web (https) avisa que una IA externa necesita el juego servido en local (el navegador bloquea `ws://127.0.0.1`). README y docs enlazan la demo.
- El pad táctil ya no se rompe si el navegador no permite capturar el puntero.
- Prueba e2e del pad estable: espera a que la partida esté lista en vez de asumir tiempos.
- Caché del service worker renovada para que se vean los cambios.

## 4.0.0 — 2026-10-31

Rediseño completo: el juego ahora corre en el navegador.

### Nuevo
- Juego web sin compilar (módulos ES + canvas): notas, holds, vida, puntos, precisión, combo, calificaciones y resultados.
- Teléfono (flechas táctiles) y PC (teclado ← ↓ ↑ → / WASD). Sin desborde a 390 px; bien a 1920 px.
- Jugadores: humano, bot perfecto, bot humanizado y **IA externa por WebSocket**, con panel de decisiones en vivo.
- Relay en Python solo con librería estándar (`agente/relay.py`), corre en Termux.
- Agentes `agente_chart.py`, `agente_observe.py` y `ejemplo_llm.py`. Protocolo documentado en `docs/protocolo.md`.
- Servidor MCP actualizado (`mcp/fnf-mcp.js`): `juego_estado`, `juego_chart`, `juego_tecla`, `juego_pensar`.
- 3 canciones originales CC0 con audio sintetizado; carga de charts (clásico, Psych, v2) y audio propios.
- Modo sin conexión (service worker), manifest instalable, español/inglés, accesibilidad revisada con axe.
- Pruebas: `node --test`, `pytest` y e2e con Playwright; CI las corre todas. Workflow de Pages incluido (desactivado).

### Cambiado
- Mismas ventanas de juicio que la v3 (45/90/135/180 ms) y la misma puntuación y vida.
- Tocar sin nota ya no castiga (ghost tapping).

### Quitado
- Charts oficiales de FNF (bopeebo, tutorial). Reemplazados por canciones originales.

### Migrar desde la v3
- Agentes nuevos: en vez de leer frames y archivos, conéctate al relay y usa los mensajes `chart`/`state` y manda `key`.
  La lógica de un agente v3 de "chart" se traduce directo: notas con `t` en ms → `key down` en `t`, `key up` al terminar.
- Los ejemplos usan `primer-paso` y `luz-de-neon` en vez de `tutorial`/`bopeebo`.
- `npm test` ahora corre `check.sh --quick`; `npm run test:all` incluye e2e. Requiere Node 22 o más.
- *(Nota histórica: el árbol `legacy/` con el motor Python v3 se eliminó después; el núcleo de juicio vive en `motor/`.)*

## 3.0.0
Motor Python con render PIL, visor HTTP y agentes Node (retirado del árbol; ver historial de git).
