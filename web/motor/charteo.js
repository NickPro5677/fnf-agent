// Generación determinista de charts FNF v2 a partir de PCM (p. ej. un MP3 decodificado).
// Misma entrada + mismas opciones ⇒ mismo JSON. Sin aleatorio ni dependencias de red.
//
// Flujo: energía por hop → BPM (autocorrelación) → onsets → cuantización al grid →
// carriles por bandas de frecuencia → call/response rival↔jugador → 3 densidades.

/** @typedef {{ t: number, d: number, l?: number }} NotaV2 */
/** @typedef {{
 *   titulo?: string,
 *   bpm?: number,
 *   offsetMs?: number,
 *   hopMs?: number,
 *   subdivision?: number,
 *   densidad?: "easy"|"normal"|"hard",
 *   color?: string,
 * }} OpcionesCharteo */

const BPM_MIN = 70;
const BPM_MAX = 180;
const HOP_MS_DEF = 10;
const VENTANA_MS = 40;

/**
 * Mezcla canales a mono (promedio). Devuelve el mismo buffer si ya es mono.
 * @param {Float32Array[]} canales
 * @returns {Float32Array}
 */
export function aMono(canales) {
  if (!canales?.length) return new Float32Array(0);
  if (canales.length === 1) return canales[0];
  const n = canales[0].length;
  const out = new Float32Array(n);
  const inv = 1 / canales.length;
  for (let i = 0; i < n; i++) {
    let s = 0;
    for (const c of canales) s += c[i] ?? 0;
    out[i] = s * inv;
  }
  return out;
}

/**
 * Energía RMS por hop (determinista, ventana fija).
 * @param {Float32Array} mono
 * @param {number} sampleRate
 * @param {number} [hopMs]
 * @returns {{ energia: Float32Array, hopMs: number }}
 */
export function energiaPorHop(mono, sampleRate, hopMs = HOP_MS_DEF) {
  const hop = Math.max(1, Math.round(sampleRate * hopMs / 1000));
  const win = Math.max(hop, Math.round(sampleRate * VENTANA_MS / 1000));
  const n = Math.max(0, Math.floor((mono.length - win) / hop) + 1);
  const energia = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const a = i * hop;
    let sum = 0;
    for (let j = 0; j < win; j++) {
      const v = mono[a + j] || 0;
      sum += v * v;
    }
    energia[i] = Math.sqrt(sum / win);
  }
  return { energia, hopMs: (hop / sampleRate) * 1000 };
}

/**
 * BPM entero más probable en [70, 180] vía autocorrelación de la energía.
 * Empate → el BPM más bajo (estable).
 * @param {Float32Array} energia
 * @param {number} hopMs
 * @returns {number}
 */
export function detectarBpm(energia, hopMs) {
  if (energia.length < 32 || hopMs <= 0) return 120;
  const media = energia.reduce((a, b) => a + b, 0) / energia.length;
  const centrada = new Float32Array(energia.length);
  for (let i = 0; i < energia.length; i++) centrada[i] = energia[i] - media;

  let mejor = 120;
  let mejorScore = -Infinity;
  for (let bpm = BPM_MIN; bpm <= BPM_MAX; bpm++) {
    const periodo = Math.round((60000 / bpm) / hopMs);
    if (periodo < 2 || periodo >= centrada.length / 2) continue;
    let score = 0;
    const lim = centrada.length - periodo;
    for (let i = 0; i < lim; i++) score += centrada[i] * centrada[i + periodo];
    // Preferir periodos que también alinean con el medio beat (refuerzo 2×).
    const medio = Math.round(periodo / 2);
    if (medio >= 2) {
      let s2 = 0;
      for (let i = 0; i < centrada.length - medio; i++) s2 += centrada[i] * centrada[i + medio];
      score += s2 * 0.25;
    }
    if (score > mejorScore + 1e-9 || (Math.abs(score - mejorScore) <= 1e-9 && bpm < mejor)) {
      mejorScore = score;
      mejor = bpm;
    }
  }
  return mejor;
}

/**
 * Onsets: picos locales del flujo de energía por encima de umbral adaptativo.
 * @param {Float32Array} energia
 * @param {number} hopMs
 * @returns {number[]} tiempos en ms
 */
export function detectarOnsets(energia, hopMs) {
  if (energia.length < 3) return [];
  const flujo = new Float32Array(energia.length);
  for (let i = 1; i < energia.length; i++) {
    const d = energia[i] - energia[i - 1];
    flujo[i] = d > 0 ? d : 0;
  }
  // Media local (ventana ~150 ms) para umbral.
  const radio = Math.max(1, Math.round(150 / hopMs));
  const onsets = [];
  let ultimo = -Infinity;
  const minSep = Math.max(1, Math.round(40 / hopMs)); // ≥ 40 ms entre onsets
  for (let i = 1; i < flujo.length - 1; i++) {
    let sum = 0;
    let n = 0;
    for (let j = i - radio; j <= i + radio; j++) {
      if (j < 0 || j >= flujo.length) continue;
      sum += flujo[j];
      n += 1;
    }
    const umbral = (sum / n) * 1.35 + 1e-6;
    if (flujo[i] >= umbral && flujo[i] >= flujo[i - 1] && flujo[i] > flujo[i + 1] && i - ultimo >= minSep) {
      onsets.push(Math.round(i * hopMs));
      ultimo = i;
    }
  }
  return onsets;
}

/**
 * Energía en 4 bandas (pasabajos / medios-bajos / medios-altos / agudos) en una ventana corta.
 * Usado para asignar carril de forma determinista.
 * @param {Float32Array} mono
 * @param {number} sampleRate
 * @param {number} tMs
 * @returns {[number, number, number, number]}
 */
export function energiaBandas(mono, sampleRate, tMs) {
  const centro = Math.round((tMs / 1000) * sampleRate);
  const half = Math.round(sampleRate * 0.02); // 40 ms
  const a = Math.max(0, centro - half);
  const b = Math.min(mono.length, centro + half);
  const bands = [0, 0, 0, 0];
  // Filtros IIR de 1 polo muy simples (coeficientes fijos → determinista).
  let lp0 = 0, lp1 = 0, lp2 = 0;
  const a0 = 0.02, a1 = 0.08, a2 = 0.2;
  for (let i = a; i < b; i++) {
    const x = mono[i];
    lp0 += a0 * (x - lp0);
    lp1 += a1 * (x - lp1);
    lp2 += a2 * (x - lp2);
    const b0 = lp0;
    const b1 = lp1 - lp0;
    const b2 = lp2 - lp1;
    const b3 = x - lp2;
    bands[0] += b0 * b0;
    bands[1] += b1 * b1;
    bands[2] += b2 * b2;
    bands[3] += b3 * b3;
  }
  return /** @type {[number, number, number, number]} */ (bands);
}

/** Empate estable: menor índice gana. */
export function carrilDominante(bands) {
  let best = 0;
  for (let i = 1; i < 4; i++) if (bands[i] > bands[best]) best = i;
  return best;
}

/**
 * Cuantiza ms al subdivision más cercano del beat.
 * @param {number} ms
 * @param {number} bpm
 * @param {number} subdivision fracción de beat (0.25 = semicorchea)
 * @param {number} [offsetMs]
 */
export function cuantizarMs(ms, bpm, subdivision, offsetMs = 0) {
  if (!(bpm > 0) || !(subdivision > 0)) return Math.round(ms);
  const paso = (60000 / bpm) * subdivision;
  const rel = ms - offsetMs;
  return Math.round(Math.round(rel / paso) * paso + offsetMs);
}

/**
 * Offset del grid: primer onset fuerte alineado al beat más cercano a 0.
 * @param {number[]} onsetsMs
 * @param {number} bpm
 */
export function estimarOffset(onsetsMs, bpm) {
  if (!onsetsMs.length) return 0;
  const beat = 60000 / bpm;
  // Usa los primeros onsets con más peso en el más temprano fuerte.
  const muestra = onsetsMs.slice(0, Math.min(12, onsetsMs.length));
  let mejorOff = 0;
  let mejorErr = Infinity;
  for (let off = 0; off < beat; off += Math.max(1, Math.round(beat / 48))) {
    let err = 0;
    for (const t of muestra) {
      const q = cuantizarMs(t, bpm, 0.25, off);
      err += Math.abs(t - q);
    }
    if (err < mejorErr) { mejorErr = err; mejorOff = off; }
  }
  return mejorOff;
}

/**
 * Filtra densidades: easy = beats fuertes, normal = 1/4, hard = casi todos los onsets.
 * @param {{ t: number, d: number, l?: number }[]} notas
 * @param {number} bpm
 * @param {"easy"|"normal"|"hard"} densidad
 * @param {number} offsetMs
 */
export function filtrarDensidad(notas, bpm, densidad, offsetMs = 0) {
  const beat = 60000 / bpm;
  if (densidad === "hard") return notas.map((n) => ({ ...n }));
  const paso = densidad === "easy" ? beat : beat / 2;
  const out = [];
  const visto = new Set();
  for (const n of notas) {
    const rel = n.t - offsetMs;
    const slot = Math.round(rel / paso);
    const snapped = Math.round(slot * paso + offsetMs);
    // En easy/normal solo conservamos notas ya cerca del grid grueso.
    if (Math.abs(n.t - snapped) > paso * 0.2) continue;
    const key = `${snapped}:${n.d}`;
    if (visto.has(key)) continue;
    visto.add(key);
    out.push({ ...n, t: snapped });
  }
  return out.sort((a, b) => a.t - b.t || a.d - b.d);
}

/**
 * A partir de onsets cuantizados construye notas con call/response (rival → jugador).
 * @param {number[]} onsetsMs
 * @param {Float32Array} mono
 * @param {number} sampleRate
 * @param {number} bpm
 * @param {number} offsetMs
 * @param {number} subdivision
 * @returns {NotaV2[]}
 */
export function onsetsANotas(onsetsMs, mono, sampleRate, bpm, offsetMs, subdivision = 0.25) {
  const beat = 60000 / bpm;
  const bloque = beat * 8; // 2 compases: 4 rival + 4 jugador
  const notas = [];
  const visto = new Set();
  let ultimoCarril = -1;

  for (const raw of onsetsMs) {
    const t = cuantizarMs(raw, bpm, subdivision, offsetMs);
    if (t < 0) continue;
    const bands = energiaBandas(mono, sampleRate, raw);
    let d = carrilDominante(bands);
    if (d === ultimoCarril) d = (d + 1 + (Math.round(t) % 3)) % 4;
    const enBloque = ((t - offsetMs) % bloque + bloque) % bloque;
    const rival = enBloque < bloque / 2;
    const dir = rival ? d + 4 : d;
    const key = `${t}:${dir}`;
    if (visto.has(key)) continue;
    visto.add(key);
    notas.push({ t, d: dir });
    ultimoCarril = d;
  }
  return notas.sort((a, b) => a.t - b.t || a.d - b.d);
}

/**
 * Genera un chart FNF v2.0.0 completo (easy/normal/hard) desde PCM mono.
 * Determinista: mismos samples + opciones ⇒ mismo objeto.
 *
 * @param {Float32Array} mono
 * @param {number} sampleRate
 * @param {OpcionesCharteo} [opts]
 */
export function generarChartDesdePcm(mono, sampleRate, opts = {}) {
  if (!(sampleRate > 0) || !mono?.length) {
    throw new Error("Audio vacío o sampleRate inválido");
  }
  const hopMs = opts.hopMs ?? HOP_MS_DEF;
  const subdivision = opts.subdivision ?? 0.25;
  const { energia } = energiaPorHop(mono, sampleRate, hopMs);
  const bpm = opts.bpm && opts.bpm > 0 ? Math.round(opts.bpm) : detectarBpm(energia, hopMs);
  const onsets = detectarOnsets(energia, hopMs);
  const offsetMs = opts.offsetMs != null ? opts.offsetMs : estimarOffset(onsets, bpm);
  const base = onsetsANotas(onsets, mono, sampleRate, bpm, offsetMs, subdivision);

  const notes = {
    easy: filtrarDensidad(base, bpm, "easy", offsetMs),
    normal: filtrarDensidad(base, bpm, "normal", offsetMs),
    hard: filtrarDensidad(base, bpm, "hard", offsetMs),
  };

  const titulo = (opts.titulo || "Sin título").trim() || "Sin título";
  const color = opts.color || "#ff6600";
  const duracionMs = Math.round((mono.length / sampleRate) * 1000);

  return {
    version: "2.0.0",
    titulo,
    bpm,
    offsetMs,
    licencia: "usuario (audio y chart locales; no subir con derechos ajenos)",
    generador: "fnf-agent/charteo",
    duracionMs,
    scrollSpeed: { easy: 1.0, normal: 1.2, hard: 1.5 },
    events: [],
    notes,
    meta: {
      onsets: onsets.length,
      color,
      sampleRate,
      hopMs,
      subdivision,
    },
  };
}

/**
 * Atajo: canales de AudioBuffer → chart.
 * @param {{ getChannelData: (i: number) => Float32Array, numberOfChannels: number, sampleRate: number, duration?: number }} buffer
 * @param {OpcionesCharteo} [opts]
 */
export function generarChartDesdeBuffer(buffer, opts = {}) {
  const canales = [];
  for (let i = 0; i < buffer.numberOfChannels; i++) canales.push(buffer.getChannelData(i));
  return generarChartDesdePcm(aMono(canales), buffer.sampleRate, opts);
}
