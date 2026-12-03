import test from "node:test";
import assert from "node:assert/strict";
import { Juego } from "../../web/motor/juego.js";
import { mensajeChart, mensajeEstado, leerMensajeAgente } from "../../web/motor/protocolo.js";
import { JugadorRemoto } from "../../web/jugadores/remoto.js";
import { leerChart } from "../../web/motor/chart.js";
import { leerJSON, simular } from "./ayuda.mjs";

const chart = { titulo: "x", bpm: 120, velocidad: 1, duracion: 2000, notas: [
  { t: 1000, lane: 0, l: 0, lado: "jugador" }, { t: 1200, lane: 3, l: 400, lado: "jugador" }, { t: 900, lane: 1, l: 0, lado: "rival" },
].sort((a, b) => a.t - b.t) };

test("mensaje chart: solo notas del jugador, con ventanas", () => {
  const m = mensajeChart(new Juego(chart), "x");
  assert.equal(m.type, "chart");
  assert.equal(m.notes.length, 2);
  assert.deepEqual(m.windows, { sick: 45, good: 90, bad: 135, miss: 180 });
});

test("mensaje state: dt por carril y próximas notas", () => {
  const j = new Juego(chart);
  j.actualizar(800);
  const m = mensajeEstado(j);
  assert.equal(m.type, "state");
  assert.deepEqual(m.lanes, [200, null, null, 400]);
  assert.equal(m.next[0].dt, 200);
  assert.equal(m.playing, true);
  j.presionar(3, 1200);
  j.actualizar(1300);
  assert.deepEqual(mensajeEstado(j).holds, [null, null, null, 300]);
});

test("leerMensajeAgente valida", () => {
  assert.deepEqual(leerMensajeAgente('{"type":"key","lane":"up","down":true,"why":"x"}'), { ok: true, type: "key", lane: 2, down: true, at: null, why: "x" });
  assert.equal(leerMensajeAgente('{"type":"key","lane":0,"down":true,"at":1234.5}').at, 1234.5);
  assert.equal(leerMensajeAgente('{"type":"key","lane":7,"down":true}').error, "lane_invalido");
  assert.equal(leerMensajeAgente('{"type":"key","lane":1,"down":"si"}').error, "down_debe_ser_booleano");
  assert.equal(leerMensajeAgente("no json").error, "json_invalido");
  assert.equal(leerMensajeAgente('{"type":"rm -rf"}').error, "tipo_desconocido");
});

test("JugadorRemoto con un WebSocket falso: un agente que reacciona al state gana", async () => {
  // WebSocket falso que hace de "relay + agente reactivo" en memoria.
  class WSFalso {
    constructor() { this.readyState = 1; setTimeout(() => { this.onopen?.(); }, 0); }
    send(txt) {
      const m = JSON.parse(txt);
      if (m.type === "hello") setTimeout(() => this.onmessage({ data: JSON.stringify({ type: "welcome", agents: 1 }) }), 0);
      if (m.type === "state") {
        this.down ??= [0, 0, 0, 0];
        m.lanes.forEach((dt, lane) => {
          if (dt !== null && dt <= 10 && !this.down[lane]) { this.down[lane] = 1; this.onmessage({ data: JSON.stringify({ type: "key", lane, down: true, why: "llega" }) }); }
          else if (this.down[lane] && m.holds[lane] === null && (dt === null || dt > 10)) { this.down[lane] = 0; this.onmessage({ data: JSON.stringify({ type: "key", lane, down: false }) }); }
        });
      }
    }
    close() {}
  }
  const remoto = new JugadorRemoto({ WS: WSFalso, hz: 1000 });
  await remoto.abrir();
  const c = leerChart(leerJSON("web/canciones/primer-paso.json"), "easy");
  const { resumen } = simular(c, remoto);
  assert.equal(resumen.resultado, "victoria");
  assert.equal(resumen.juicios.miss, 0);
});

test("JugadorRemoto reinicia temporizadores al repetir canción sobre la misma instancia", async () => {
  const enviados = [];
  class WSFalso {
    constructor() { this.readyState = 1; setTimeout(() => { this.onopen?.(); }, 0); }
    send(txt) {
      const m = JSON.parse(txt);
      enviados.push(m);
      if (m.type === "hello") setTimeout(() => this.onmessage({ data: JSON.stringify({ type: "welcome", agents: 1 }) }), 0);
      if (m.type === "state") {
        this.down ??= [0, 0, 0, 0];
        m.lanes.forEach((dt, lane) => {
          if (dt !== null && dt <= 10 && !this.down[lane]) { this.down[lane] = 1; this.onmessage({ data: JSON.stringify({ type: "key", lane, down: true, why: "llega" }) }); }
          else if (this.down[lane] && m.holds[lane] === null && (dt === null || dt > 10)) { this.down[lane] = 0; this.onmessage({ data: JSON.stringify({ type: "key", lane, down: false }) }); }
        });
      }
    }
    close() {}
  }

  const remoto = new JugadorRemoto({ WS: WSFalso, hz: 30, modo: "v2" });
  await remoto.abrir();
  const c = leerChart(leerJSON("web/canciones/primer-paso.json"), "easy");

  const r1 = simular(c, remoto).resumen;
  assert.equal(r1.resultado, "victoria");
  const indiceInicioSegunda = enviados.length;

  remoto.desconectar();
  const r2 = simular(c, remoto).resumen;
  assert.equal(r2.resultado, "victoria");
  assert.equal(r2.juicios.miss, 0);

  const segunda = enviados.slice(indiceInicioSegunda);
  const statesSegunda = segunda.filter((m) => m.type === "state");
  const pingsSegunda = segunda.filter((m) => m.type === "ping");
  assert.ok(statesSegunda.length > 10, `esperaba múltiples state en la 2ª partida, llegaron ${statesSegunda.length}`);
  assert.ok(pingsSegunda.length >= 2, `esperaba pings en la 2ª partida, llegaron ${pingsSegunda.length}`);
  assert.ok(pingsSegunda[0].sent < 0, `el primer ping de la 2ª partida debe salir desde t < 0, fue ${pingsSegunda[0].sent}`);
});
