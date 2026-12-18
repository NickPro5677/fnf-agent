// Textos en español (por defecto) e inglés.
const EN = {
  elige: "1. Pick a song", propia: "Use my own chart and audio",
  "propia-ayuda": "Accepts FNF 0.8+ (v2.0.0), classic FNF and Psych Engine charts. Your files never leave your device.",
  "charteo-titulo": "Create chart from MP3",
  "charteo-ayuda": "Builds a precise, repeatable chart from the audio. Then edit it on your phone and save it to your library.",
  "charteo-nombre": "Title", "charteo-generar": "Generate chart", "charteo-editar": "Edit",
  "charteo-guardar": "Save to library", "biblio-titulo": "Your library",
  "biblio-ayuda": "Songs you uploaded on this device (IndexedDB). Pick one to play or edit.",
  quien: "2. Who plays?", "j-humano": "You", "j-humano-d": "Touch arrows or keyboard (← ↓ ↑ → or WASD)",
  "j-perfecto": "Perfect bot", "j-perfecto-d": "Never misses. Hear how it should sound.",
  "j-humanizado": "Bot with a profile", "j-humanizado-d": "Pro, beginner, nervous, tired… misses like a person.",
  perfil: "Profile", "p-perfecto": "Perfect", "p-pro": "Pro", "p-bueno": "Good", "p-novato": "Beginner", "p-nervioso": "Nervous", "p-cansado": "Tired", "p-personalizado": "Custom",
  semilla: "Seed", "semilla-ayuda": "Empty = different every time. With a number, the bot replays the same game.",
  "pz-sigma": "Spread", "pz-sesgo": "Tendency (− early, + late)", "pz-cansancio": "Fatigue", "pz-presion": "Nerves on a high combo", "pz-salto": "Notes it skips",
  histo: "Timing spread (left = early, right = late)", vs: "You vs Bot",
  "j-remoto": "External AI", "j-remoto-d": "Your agent (Python, JS, LLM…) connects over WebSocket and competes on the same chart.",
  precision: "Bot accuracy", "url-relay": "Relay server", conectar: "Connect",
  "ia-ajustes": "External AI settings", puerto: "Port", token: "Token", ver: "Show",
  "token-ayuda": "<code>python agente/relay.py</code> shows it when it starts. Without the token nobody gets in.",
  "modo-ia": "Protocol", "modo-v1": "v1 (old)", hz: "States per second", lookahead: "Notes in advance", compensacion: "Latency compensation",
  "comp-auto": "Automatic (measures ping)", "comp-manual": "Manual", "comp-no": "Off", "comp-ms": "Manual compensation", probar: "Test connection",
  "perfiles-ia": "Saved profiles", "perfil-ia": "Profile", "perfil-ia-ninguno": "— pick a profile —", borrar: "Delete", "perfil-ia-nombre": "Profile name",
  guardar: "Save", exportar: "Export", importar: "Import", "perfiles-ayuda": "Profiles are saved on this device. The token is never exported.", "ia-log": "Log",
  "relay-ayuda": "In Termux: <code>python agente/relay.py</code> then <code>python agente/agente_chart.py</code>.",
  "aviso-https": "You are on the web demo (https). The browser won't let this page connect to <code>ws://127.0.0.1</code>. To play with an AI, run the game locally: <code>python -m http.server 8000 -d web</code> and open <code>http://127.0.0.1:8000</code>.",
  ajustes: "3. Settings", dificultad: "Difficulty", velocidad: "Note speed", retraso: "Audio delay", sonido: "Music",
  jugar: "▶ Play", pie: "Free project (MIT). Works offline after the first visit. Inspired by Friday Night Funkin'; includes no official music, charts or art.",
  "heroe-titulo": "Where AIs learn the beat",
  "heroe-sub": "You, a bot, or your own external AI: same arrows, same tempo, same judgement.",
  "heroe-cta": "Get started",
  "menos-efectos": "Fewer effects (for slow phones)", tactil: "Touch controls and screen",
  "pad-modo": "Touch control type", "pad-columnas": "Columns over the arrows", "pad-botones": "Buttons at the bottom",
  downscroll: "Note direction", "ds-auto": "Automatic (downwards on phones)", "ds-si": "Downwards (receptors at the bottom)", "ds-no": "Upwards (receptors at the top)",
  "pad-alto": "Touch zone height", "pad-opacidad": "Column glow", vibrar: "Vibrate on touch", "ver-zonas": "Show touch zones (to check)",
  grafica: "Timing of each note (centre = perfect, up = late, down = early)",
  puntos: "Score", prec: "Accuracy", fallos: "Misses", salir: "✕ Exit", "combo-max": "Max combo", repetir: "↻ Retry", menu: "Menu",
};
const ES_EXTRA = {
  notas: "notas", "tu-cancion": "Tu canción", conectando: "Conectando…", conectado: "✓ Conectado", agentes: "agente(s)",
  desconectado: "Desconectado", "relay-ayuda-corta": "¿Está corriendo agente/relay.py?", "sin-notas": "El chart no tiene notas del jugador",
  error: "Error", victoria: "¡Victoria!", derrota: "Derrota", jugo: "Jugó",
  "falta-token": "Falta el token (lo muestra el relay al arrancar)", "prueba-ok": "Conexión correcta", "sin-agentes": "arranca tu agente",
  "perfil-usado": "Perfil cargado", "perfil-guardado": "Perfil guardado", "perfil-borrado": "Perfil borrado",
  "perfiles-exportados": "Perfiles exportados (sin token)", "perfiles-importados": "Perfiles importados",
  "d-perfecto": "Nunca falla: todo Sick.", "d-pro": "Casi siempre Sick; muy raro que falle.", "d-bueno": "Juega bien, algún Good y pocos fallos.",
  "d-novato": "Va tarde, se pierde en las ráfagas y falla a menudo.", "d-nervioso": "Se adelanta y empeora cuanto más combo lleva.",
  "d-cansado": "Empieza bien y se cansa hacia el final.", "d-personalizado": "Tú eliges cómo falla.",
  "errores-vivo": "desfase (ms)", media: "media", desv: "desviación",   "vs-tu": "Tú (mejor)", "vs-bot": "Bot", "vs-precision": "Precisión",
  "vs-puntos": "Puntos", "vs-fallos": "Fallos", "vs-media": "Desfase medio", "vs-letra": "Nota", "vs-sin-bot": "Prueba un bot en esta canción para compararte.", "semilla-c": "semilla", "vs-nada": "Juega tú esta canción para compararte con el bot.",
  "charteo-falta": "Elige un archivo de audio primero", "charteo-trabajando": "Analizando audio…",
  "charteo-sin-audio": "Este navegador no tiene Web Audio", "charteo-listo": "listo para editar",
  "charteo-guardado": "Guardado en biblioteca", "biblio-vacia": "Aún no hay canciones guardadas.",
  "biblio-error": "No se pudo abrir la biblioteca en este navegador.", "biblio-usar": "Usar",
  "biblio-no": "Esa canción ya no está en la biblioteca", "biblio-borrada": "Eliminada de la biblioteca",
  "editor-titulo": "Editor de chart", "editor-pad": "Añadir nota",
  "editor-ayuda": "Toca una flecha para poner o quitar una nota en el tiempo actual. Arrastra la pista para moverte.",
  borrar: "Borrar",

};
const EN_EXTRA = {
  notas: "notes", "tu-cancion": "Your song", conectando: "Connecting…", conectado: "✓ Connected", agentes: "agent(s)",
  desconectado: "Disconnected", "relay-ayuda-corta": "Is agente/relay.py running?", "sin-notas": "The chart has no player notes",
  error: "Error", victoria: "Victory!", derrota: "Defeat", jugo: "Played by",
  "falta-token": "Missing token (the relay shows it when it starts)", "prueba-ok": "Connection OK", "sin-agentes": "start your agent",
  "perfil-usado": "Profile loaded", "perfil-guardado": "Profile saved", "perfil-borrado": "Profile deleted",
  "perfiles-exportados": "Profiles exported (no token)", "perfiles-importados": "Profiles imported",
  "d-perfecto": "Never misses: all Sick.", "d-pro": "Almost always Sick; rarely misses.", "d-bueno": "Plays well, a few Goods and few misses.",
  "d-novato": "Late, gets lost in fast streams and misses often.", "d-nervioso": "Rushes and gets worse the higher the combo.",
  "d-cansado": "Starts well and gets tired towards the end.", "d-personalizado": "You choose how it misses.",
  "errores-vivo": "timing (ms)", media: "mean", desv: "spread",   "vs-tu": "You (best)", "vs-bot": "Bot", "vs-precision": "Accuracy",
  "vs-puntos": "Score", "vs-fallos": "Misses", "vs-media": "Mean timing", "vs-letra": "Grade", "vs-sin-bot": "Try a bot on this song to compare.", "semilla-c": "seed", "vs-nada": "Play this song yourself to compare with the bot.",
  "charteo-falta": "Pick an audio file first", "charteo-trabajando": "Analyzing audio…",
  "charteo-sin-audio": "This browser has no Web Audio", "charteo-listo": "ready to edit",
  "charteo-guardado": "Saved to library", "biblio-vacia": "No saved songs yet.",
  "biblio-error": "Could not open the library in this browser.", "biblio-usar": "Use",
  "biblio-no": "That song is no longer in the library", "biblio-borrada": "Removed from library",
  "editor-titulo": "Chart editor", "editor-pad": "Add note",
  "editor-ayuda": "Tap an arrow to add or remove a note at the current time. Drag the track to move.",
  borrar: "Delete",

};

let actual = localStorage.getItem("fnf-idioma") || (navigator.language?.startsWith("es") ? "es" : "es");
const originales = new Map();

export const idioma = () => actual;
export function traducir(k) { return (actual === "en" ? EN_EXTRA : ES_EXTRA)[k] ?? k; }

export function cambiarIdioma(nuevo) {
  actual = nuevo || (actual === "es" ? "en" : "es");
  localStorage.setItem("fnf-idioma", actual);
  document.documentElement.lang = actual;
  document.querySelectorAll("[data-i18n]").forEach((el) => {
    if (!originales.has(el)) originales.set(el, el.innerHTML);
    const k = el.dataset.i18n;
    el.innerHTML = actual === "en" && EN[k] ? EN[k] : originales.get(el);
  });
  const b = document.querySelector("#btn-idioma");
  if (b) b.lang = actual === "es" ? "en" : "es";
  if (b) b.innerHTML = actual === "es" ? 'EN <span class="sr">(English)</span>' : 'ES <span class="sr">(español)</span>';
  const dif = document.querySelector("#dificultad");
  if (dif) [...dif.options].forEach((o, i) => { o.textContent = (actual === "en" ? ["Easy", "Normal", "Hard"] : ["Fácil", "Normal", "Difícil"])[i]; });
}
