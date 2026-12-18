import test from "node:test";
import assert from "node:assert/strict";
import {
  aMono,
  energiaPorHop,
  detectarBpm,
  detectarOnsets,
  cuantizarMs,
  carrilDominante,
  generarChartDesdePcm,
  generarChartDesdeBuffer,
  filtrarDensidad,
} from "../../web/motor/charteo.js";
import { leerChart, detectarFormato } from "../../web/motor/chart.js";

/** Tono + clicks en beats: señal sintética con BPM conocido. */
function sintetizar(bpm, segundos, sampleRate = 22050) {
  const n = Math.floor(segundos * sampleRate);
  const out = new Float32Array(n);
  const beat = 60 / bpm;
  for (let i = 0; i < n; i++) {
    const t = i / sampleRate;
    // tono continuo suave
    out[i] = 0.08 * Math.sin(2 * Math.PI * 220 * t);
    // click en cada beat (y a veces en el off-beat)
    const fase = t % beat;
    if (fase < 0.02) out[i] += 0.9 * (1 - fase / 0.02);
    if ((t % (beat * 2)) > beat && (t % (beat * 2)) < beat + 0.015) out[i] += 0.45;
  }
  return out;
}

test("aMono promedia canales", () => {
  const L = new Float32Array([1, 0, -1]);
  const R = new Float32Array([1, 2, 1]);
  assert.deepEqual([...aMono([L, R])], [1, 1, 0]);
  assert.equal(aMono([L]), L);
});

test("detectarBpm encuentra el tempo de una señal sintética", () => {
  const bpm = 120;
  const mono = sintetizar(bpm, 8);
  const { energia, hopMs } = energiaPorHop(mono, 22050, 10);
  const detectado = detectarBpm(energia, hopMs);
  assert.ok(Math.abs(detectado - bpm) <= 2, `BPM ${detectado} lejos de ${bpm}`);
});

test("detectarOnsets marca los beats fuertes", () => {
  const bpm = 100;
  const mono = sintetizar(bpm, 4);
  const { energia, hopMs } = energiaPorHop(mono, 22050, 10);
  const onsets = detectarOnsets(energia, hopMs);
  assert.ok(onsets.length >= 6, `pocos onsets: ${onsets.length}`);
  // En cada beat esperado (±80 ms) debe haber al menos un onset.
  const beatMs = 60000 / bpm;
  let aciertos = 0;
  for (let b = 1; b <= 6; b++) {
    const esperado = Math.round(b * beatMs);
    if (onsets.some((t) => Math.abs(t - esperado) <= 80)) aciertos += 1;
  }
  assert.ok(aciertos >= 4, `solo ${aciertos}/6 beats con onset`);
});

test("cuantizarMs es estable y simétrica", () => {
  assert.equal(cuantizarMs(1000, 120, 0.25, 0), 1000); // beat exacto a 120 = 500 ms → 2 beats
  assert.equal(cuantizarMs(510, 120, 0.25, 0), 500);
  assert.equal(cuantizarMs(490, 120, 0.25, 0), 500);
});

test("carrilDominante es determinista ante empates (menor índice)", () => {
  assert.equal(carrilDominante([3, 3, 1, 0]), 0);
  assert.equal(carrilDominante([1, 5, 5, 2]), 1);
  assert.equal(carrilDominante([0, 0, 0, 9]), 3);
});

test("generarChartDesdePcm es determinista y produce v2 jugable", () => {
  const mono = sintetizar(128, 6);
  const a = generarChartDesdePcm(mono, 22050, { titulo: "Prueba", bpm: 128 });
  const b = generarChartDesdePcm(mono, 22050, { titulo: "Prueba", bpm: 128 });
  assert.equal(detectarFormato(a), "v2");
  assert.deepEqual(a.notes, b.notes);
  assert.equal(a.bpm, 128);
  assert.equal(a.titulo, "Prueba");
  assert.ok(a.notes.easy.length <= a.notes.normal.length);
  assert.ok(a.notes.normal.length <= a.notes.hard.length);
  const interno = leerChart(a, "normal");
  assert.ok(interno.notas.some((n) => n.lado === "jugador"));
  assert.ok(interno.notas.some((n) => n.lado === "rival"));
});

test("generarChartDesdeBuffer usa getChannelData", () => {
  const mono = sintetizar(100, 3);
  const buffer = {
    numberOfChannels: 1,
    sampleRate: 22050,
    getChannelData: () => mono,
  };
  const chart = generarChartDesdeBuffer(buffer, { titulo: "Buf", bpm: 100 });
  assert.equal(chart.bpm, 100);
  assert.ok(chart.notes.hard.length > 0);
});

test("filtrarDensidad no inventa tiempos fuera del grid grueso", () => {
  const notas = [
    { t: 0, d: 0 },
    { t: 125, d: 1 },
    { t: 500, d: 2 },
    { t: 1000, d: 3 },
  ];
  const easy = filtrarDensidad(notas, 120, "easy", 0);
  // A 120 BPM, beat = 500 ms: easy solo conserva cercanos a múltiplos de 500
  assert.ok(easy.every((n) => n.t % 500 === 0));
  assert.ok(easy.length >= 2);
});

test("audio vacío lanza error claro", () => {
  assert.throws(() => generarChartDesdePcm(new Float32Array(0), 44100), /vacío|sampleRate/i);
});
