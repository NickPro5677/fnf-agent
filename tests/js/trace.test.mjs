import test from "node:test";
import assert from "node:assert/strict";
import net from "node:net";
import { conectarSpectator } from "../../tools/bench/trace.mjs";
import { arrancarRelay, TOKEN } from "../e2e/servidor.mjs";

function puertoLibre() {
  return new Promise((ok, mal) => {
    const s = net.createServer();
    s.unref();
    s.once("error", mal);
    s.listen(0, "127.0.0.1", () => {
      const { port } = s.address();
      s.close((e) => (e ? mal(e) : ok(port)));
    });
  });
}

function esperarMensaje(ws, tipo, cumple = () => true) {
  return new Promise((ok) => {
    const onMsg = (e) => {
      const m = JSON.parse(e.data);
      if (m.type === tipo && cumple(m)) {
        ws.removeEventListener("message", onMsg);
        ok(m);
      }
    };
    ws.addEventListener("message", onMsg);
  });
}

async function abrirCliente(url, hello) {
  const ws = new WebSocket(url);
  await new Promise((ok, mal) => { ws.onopen = ok; ws.onerror = mal; });
  ws.send(JSON.stringify(hello));
  await esperarMensaje(ws, "welcome");
  return ws;
}

test("spectator rechaza de inmediato con token inválido tras open", async (t) => {
  const puerto = await puertoLibre();
  const relay = await arrancarRelay(puerto);
  t.after(() => relay.kill("SIGTERM"));

  const inicio = performance.now();
  const spec = conectarSpectator(`ws://127.0.0.1:${puerto}`, "token-malo-1234");
  t.after(() => spec.close());

  await assert.rejects(() => spec.listo, /token_invalido/);
  assert.ok(performance.now() - inicio < 2000, "debe fallar rápido sin esperar 15 s");
});

test("spectator clasifica dir por origen y mide rttSamples sin colisiones de id", async (t) => {
  const puerto = await puertoLibre();
  const relay = await arrancarRelay(puerto, { retraso: 25 });
  t.after(() => relay.kill("SIGTERM"));

  const url = `ws://127.0.0.1:${puerto}`;
  const spec = conectarSpectator(url, TOKEN, { name: "bench-test" });
  t.after(() => spec.close());
  await spec.listo;

  const juego = await abrirCliente(url, { type: "hello", role: "game", name: "nav", token: TOKEN, v: 2, caps: ["at", "ping"] });
  t.after(() => { try { juego.close(); } catch { /* ok */ } });
  const agente = await abrirCliente(url, { type: "hello", role: "agent", name: "bot", token: TOKEN, v: 2, caps: ["at", "ping"] });
  t.after(() => { try { agente.close(); } catch { /* ok */ } });

  // Juego y agente envían ping con el MISMO id = 1 simultáneamente.
  const pingEnAgenteP = esperarMensaje(agente, "ping", (m) => m.id === 1);
  const pingEnJuegoP = esperarMensaje(juego, "ping", (m) => m.id === 1);
  juego.send(JSON.stringify({ type: "ping", id: 1, sent: 100 }));
  agente.send(JSON.stringify({ type: "ping", id: 1, sent: 200 }));

  const [pingEnAgente, pingEnJuego] = await Promise.all([pingEnAgenteP, pingEnJuegoP]);

  // Ambos contestan pong con su to_id correspondiente.
  const pongEnJuegoP = esperarMensaje(juego, "pong", (m) => m.id === 1);
  const pongEnAgenteP = esperarMensaje(agente, "pong", (m) => m.id === 1);
  agente.send(JSON.stringify({ type: "pong", id: 1, sent: 100, to_id: pingEnAgente.from_id }));
  juego.send(JSON.stringify({ type: "pong", id: 1, sent: 200, t: 500, to_id: pingEnJuego.from_id }));
  await Promise.all([pongEnJuegoP, pongEnAgenteP]);

  // También enviamos state y key para validar clasificación de dir.
  const keyEnJuegoP = esperarMensaje(juego, "key");
  const stateEnAgenteP = esperarMensaje(agente, "state");
  juego.send(JSON.stringify({ type: "state", t: 10, playing: true }));
  agente.send(JSON.stringify({ type: "key", lane: 0, down: true }));
  await Promise.all([keyEnJuegoP, stateEnAgenteP]);
  await new Promise((r) => setTimeout(r, 120));

  assert.equal(spec.rttSamples.length, 2, `esperaba 2 muestras RTT, obtuve ${spec.rttSamples.length}`);
  assert.ok(spec.rttSamples.every((ms) => ms >= 20), `RTT con retraso debe ser >= 20 ms: ${spec.rttSamples}`);

  const porTipo = (tipo) => spec.events.filter((e) => e.msg?.type === tipo);
  assert.ok(porTipo("welcome").every((e) => e.dir === "relay"));
  assert.ok(porTipo("peers").every((e) => e.dir === "relay"));
  assert.ok(porTipo("state").every((e) => e.dir === "game"));
  assert.ok(porTipo("key").every((e) => e.dir === "agent"));

  const pingsDirs = porTipo("ping").map((e) => e.dir).sort();
  const pongsDirs = porTipo("pong").map((e) => e.dir).sort();
  assert.deepEqual(pingsDirs, ["agent", "game"]);
  assert.deepEqual(pongsDirs, ["agent", "game"]);
});

test("arrancarRelay falla rápido si el puerto ya está ocupado", async (t) => {
  const ocupado = net.createServer();
  await new Promise((ok) => ocupado.listen(0, "127.0.0.1", ok));
  t.after(() => ocupado.close());
  const { port } = ocupado.address();

  const inicio = performance.now();
  await assert.rejects(() => arrancarRelay(port, { timeoutMs: 5000 }), /terminó antes de estar listo/);
  assert.ok(performance.now() - inicio < 3000, "debe fallar rápido al morir relay.py");
});
