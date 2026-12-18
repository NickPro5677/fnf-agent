import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { Juego, juzgar, precision, letra } from "../../web/motor/juego.js";
import { VENTANAS, PUNTOS, VIDA } from "../../web/motor/constantes.js";
import { RAIZ } from "./ayuda.mjs";

const chart = (notas) => ({ titulo: "t", bpm: 120, velocidad: 1, notas, duracion: Math.max(...notas.map((n) => n.t + n.l)) });
const n = (t, lane = 0, l = 0, lado = "jugador") => ({ t, lane, l, lado });

test("las ventanas y puntos coinciden con el núcleo Rust (fnf-motor)", () => {
  const rs = fs.readFileSync(path.join(RAIZ, "motor/src/constantes.rs"), "utf8");
  const bloque = (nombre) => {
    const m = rs.match(new RegExp(`pub const ${nombre}:[^=]*=\\s*([\\s\\S]*?);`));
    assert.ok(m, `falta const ${nombre} en constantes.rs`);
    return m[1];
  };
  const campo = (texto, nombre) => {
    const m = texto.match(new RegExp(`${nombre}:\\s*([\\d.]+)`));
    assert.ok(m, `falta campo ${nombre}`);
    return Number(m[1]);
  };
  const ventanas = bloque("VENTANAS");
  const puntos = bloque("PUNTOS");
  const vida = bloque("VIDA");
  assert.equal(VENTANAS.sick, campo(ventanas, "sick"));
  assert.equal(VENTANAS.good, campo(ventanas, "good"));
  assert.equal(VENTANAS.bad, campo(ventanas, "bad"));
  assert.equal(VENTANAS.miss, campo(ventanas, "miss"));
  assert.equal(PUNTOS.sick, campo(puntos, "sick"));
  assert.equal(PUNTOS.good, campo(puntos, "good"));
  assert.equal(PUNTOS.bad, campo(puntos, "bad"));
  assert.equal(PUNTOS.sustain, campo(puntos, "sustain"));
  assert.equal(VIDA.sick, campo(vida, "sick"));
  assert.equal(VIDA.good, campo(vida, "good"));
  assert.equal(VIDA.bad, campo(vida, "bad"));
  assert.equal(VIDA.miss, campo(vida, "miss"));
  assert.equal(VIDA.holdRoto, campo(vida, "hold_roto"));
});

test("juzgar usa los bordes exactos", () => {
  assert.equal(juzgar(0), "sick");
  assert.equal(juzgar(45), "sick");
  assert.equal(juzgar(-46), "good");
  assert.equal(juzgar(90), "good");
  assert.equal(juzgar(135), "bad");
  assert.equal(juzgar(136), null);
});

test("pulsar a tiempo da sick y suma combo y puntos", () => {
  const j = new Juego(chart([n(1000), n(1500, 1)]));
  assert.equal(j.presionar(0, 1010).juicio, "sick");
  assert.equal(j.puntos, 350 + 10);
  assert.equal(j.presionar(1, 1560).juicio, "good");
  assert.equal(j.puntos, 360 + 200 + 20);
  assert.equal(j.combo, 2);
});

test("pulsar sin nota no castiga; demasiado pronto se ignora", () => {
  const j = new Juego(chart([n(1000)]));
  assert.equal(j.presionar(2, 1000), null);
  assert.equal(j.presionar(0, 830), null);
  assert.equal(j.j.miss, 0);
});

test("pulsar tarde fuera de bad (136-180 ms) es miss", () => {
  const j = new Juego(chart([n(1000)]));
  assert.equal(j.presionar(0, 1170).juicio, "miss");
  assert.equal(j.combo, 0);
});

test("no pulsar: miss al pasar 180 ms y baja la vida", () => {
  const j = new Juego(chart([n(1000)]));
  j.actualizar(1180);
  assert.equal(j.j.miss, 0);
  const ev = j.actualizar(1181);
  assert.equal(ev[0].juicio, "miss");
  assert.ok(Math.abs(j.vida - (0.5 - 0.047)) < 1e-9);
});

test("notas largas: mantener da +50, soltar pronto es miss", () => {
  const j = new Juego(chart([n(1000, 0, 500), n(3000, 1, 500)]));
  j.presionar(0, 1000);
  j.actualizar(1300);
  assert.equal(j.notas[0].estado, "hold");
  j.actualizar(1500);
  assert.equal(j.notas[0].estado, "hecha");
  assert.equal(j.puntos, 360 + 50);
  j.presionar(1, 3000);
  j.soltar(1, 3100);
  assert.equal(j.notas[1].estado, "fallo");
  assert.equal(j.j.miss, 1);
});

test("soltar un hold justo antes del final (margen) cuenta como completo", () => {
  const j = new Juego(chart([n(1000, 0, 500)]));
  j.presionar(0, 1000);
  const ev = j.soltar(0, 1450);
  assert.equal(ev[0].ok, true);
});

test("las notas del rival se tocan solas y no cuentan", () => {
  const j = new Juego(chart([n(500, 2, 0, "rival"), n(1000)]));
  const ev = j.actualizar(600);
  assert.equal(ev[0].tipo, "rival");
  assert.equal(j.jugables.length, 1);
  const ambos = new Juego(chart([n(500, 2, 0, "rival"), n(1000)]), { ambosLados: true });
  assert.equal(ambos.jugables.length, 2);
});

test("sin vida es derrota; pasar el final es victoria", () => {
  const muchas = Array.from({ length: 20 }, (_, i) => n(1000 + i * 200));
  const j = new Juego(chart(muchas));
  j.actualizar(99999);
  assert.equal(j.resultado, "derrota");
  const k = new Juego(chart([n(100)]));
  k.presionar(0, 100);
  k.actualizar(100 + 1501);
  assert.equal(k.resultado, "victoria");
});

test("precisión y letra", () => {
  assert.equal(precision({ sick: 0, good: 0, bad: 0, miss: 0 }), 1);
  assert.equal(precision({ sick: 1, good: 1, bad: 0, miss: 0 }), 0.875);
  assert.equal(letra(1, 0), "S+");
  assert.equal(letra(0.5, 3), "D");
});

test("cursores: miss y rival en chart denso dan el mismo resultado que el barrido completo", () => {
  const notas = [];
  for (let i = 0; i < 400; i++) {
    notas.push(n(500 + i * 50, i % 4, 0, i % 5 === 0 ? "rival" : "jugador"));
  }
  const j = new Juego(chart(notas));
  // Tocamos perfectas las primeras 40 jugables y dejamos el resto
  let tocadas = 0;
  for (const nota of j.jugables) {
    if (tocadas >= 40) break;
    j.actualizar(nota.t);
    assert.equal(j.presionar(nota.lane, nota.t).juicio, "sick");
    tocadas += 1;
  }
  assert.ok(j.iActivo > 0, "el cursor de actualizar avanza");
  assert.ok(j.iJugable > 0, "el cursor de jugables avanza");
  j.actualizar(j.fin + 1);
  assert.equal(j.resultado, "derrota"); // muchas miss
  assert.equal(j.j.sick, 40);
  assert.ok(j.j.miss > 100);
});

test("hold que cruza una nota rival futura se completa al soltar / al fin", () => {
  const j = new Juego(chart([n(1000, 0, 800), n(1400, 1, 0, "rival"), n(2000, 2)]));
  j.presionar(0, 1000);
  assert.equal(j.notas[0].estado, "hold");
  const rival = j.actualizar(1400);
  assert.equal(rival[0].tipo, "rival");
  assert.equal(j.notas[0].estado, "hold");
  j.actualizar(1800);
  assert.equal(j.notas[0].estado, "hecha");
  assert.equal(j.j.miss, 0);
});
