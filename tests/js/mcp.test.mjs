import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import net from "node:net";
import path from "node:path";
import fs from "node:fs";
import os from "node:os";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { RAIZ } from "./ayuda.mjs";

const TOKEN = "mcp-prueba-" + Math.random().toString(36).slice(2, 8);
const ENV = { ...process.env, HOME: fs.mkdtempSync(path.join(os.tmpdir(), "fnf-mcp-")), FNF_TOKEN: TOKEN };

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

function esperarMensaje(ws, tipo) {
  return new Promise((ok) => {
    const onMsg = (e) => {
      const m = JSON.parse(e.data);
      if (m.type === tipo) { ws.removeEventListener("message", onMsg); ok(m); }
    };
    ws.addEventListener("message", onMsg);
  });
}

async function lanzarRelay(puerto) {
  const relay = spawn("python3", [path.join(RAIZ, "agente/relay.py"), "--port", String(puerto), "--token", TOKEN], { stdio: ["ignore", "pipe", "inherit"], env: ENV });
  await new Promise((ok, mal) => {
    const timer = setTimeout(() => mal(new Error("relay no arrancó a tiempo")), 10000);
    relay.once("error", (e) => { clearTimeout(timer); mal(e); });
    relay.once("exit", (code) => { clearTimeout(timer); mal(new Error(`relay salió pronto (${code})`)); });
    relay.stdout.on("data", (d) => {
      if (String(d).includes("listo")) { clearTimeout(timer); ok(); }
    });
  });
  return relay;
}

async function pararRelay(relay) {
  if (!relay || relay.exitCode != null) return;
  const cerrado = new Promise((ok) => relay.once("exit", ok));
  relay.kill("SIGTERM");
  await cerrado;
}

async function conectarJuego(url) {
  const juego = new WebSocket(url);
  await new Promise((ok, mal) => { juego.onopen = ok; juego.onerror = mal; });
  juego.send(JSON.stringify({ type: "hello", role: "game", name: "test", token: TOKEN, v: 2, caps: ["at", "ping"] }));
  await esperarMensaje(juego, "welcome");
  return juego;
}

test("MCP: un cliente MCP habla con el juego a través del relay", async (t) => {
  const puerto = await puertoLibre();
  const urlRelay = `ws://127.0.0.1:${puerto}`;
  const relay = await lanzarRelay(puerto);
  t.after(() => pararRelay(relay));

  const juego = await conectarJuego(urlRelay);
  t.after(() => { try { juego.close(); } catch { /* ok */ } });

  const cliente = new Client({ name: "test", version: "1.0.0" });
  await cliente.connect(new StdioClientTransport({ command: "node", args: [path.join(RAIZ, "mcp/fnf-mcp.js")], env: { ...ENV, FNF_RELAY: urlRelay } }));
  t.after(() => cliente.close());

  const { tools } = await cliente.listTools();
  assert.deepEqual(tools.map((x) => x.name).sort(), ["juego_chart", "juego_estado", "juego_latencia", "juego_pensar", "juego_tecla"]);

  const llegaTecla = esperarMensaje(juego, "key");
  await cliente.callTool({ name: "juego_tecla", arguments: { lane: 1, down: true, at: 900, why: "prueba" } });
  const k = await llegaTecla;
  assert.equal(k.at, 900);
  assert.equal(k.lane, 1);
  assert.equal(k.from, "MCP");

  juego.send(JSON.stringify({ type: "state", t: 42, playing: true }));
  await new Promise((r) => setTimeout(r, 150));
  const r = await cliente.callTool({ name: "juego_estado", arguments: {} });
  assert.equal(JSON.parse(r.content[0].text).estado.t, 42);
});

test("MCP: juego_latencia responde rápido al recibir pong y reconecta tras cierre del relay", async (t) => {
  const puerto = await puertoLibre();
  const urlRelay = `ws://127.0.0.1:${puerto}`;
  let relay = await lanzarRelay(puerto);
  t.after(() => pararRelay(relay));

  let juego = await conectarJuego(urlRelay);
  t.after(() => { try { juego.close(); } catch { /* ok */ } });

  // El juego responde pong inmediatamente al ping del agente MCP.
  juego.addEventListener("message", (e) => {
    const m = JSON.parse(e.data);
    if (m.type === "ping") {
      juego.send(JSON.stringify({ type: "pong", id: m.id, sent: m.sent, to_id: m.from_id }));
    }
  });

  const cliente = new Client({ name: "test-latencia", version: "1.0.0" });
  await cliente.connect(new StdioClientTransport({ command: "node", args: [path.join(RAIZ, "mcp/fnf-mcp.js")], env: { ...ENV, FNF_RELAY: urlRelay } }));
  t.after(() => cliente.close());

  const inicio = performance.now();
  const resLat = await cliente.callTool({ name: "juego_latencia", arguments: {} });
  const tardado = performance.now() - inicio;
  assert.ok(tardado < 500, `juego_latencia tardó ${Math.round(tardado)} ms (esperaba < 500 ms)`);
  const payload = JSON.parse(resLat.content[0].text);
  assert.equal(typeof payload.latenciaMs, "number");
  assert.ok(payload.latenciaMs >= 0 && payload.latenciaMs < 500);

  // Cerrar el relay actual fuerza el cierre de la conexión WS del servidor MCP.
  juego.close();
  await pararRelay(relay);
  await new Promise((r) => setTimeout(r, 100));

  // Levantar un relay nuevo en el mismo puerto y verificar que MCP reconecta en la siguiente llamada.
  relay = await lanzarRelay(puerto);
  juego = await conectarJuego(urlRelay);

  const llegaTecla = esperarMensaje(juego, "key");
  await cliente.callTool({ name: "juego_tecla", arguments: { lane: 2, down: true, at: 1500, why: "reconectado" } });
  const k = await llegaTecla;
  assert.equal(k.lane, 2);
  assert.equal(k.at, 1500);
  assert.equal(k.why, "reconectado");
});
