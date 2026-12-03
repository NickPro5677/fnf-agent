#!/usr/bin/env node
// Servidor MCP opcional: deja que un cliente MCP (por ejemplo un asistente de IA) juegue
// conectándose al relay como un agente más (protocolo v2). Necesita Node 22+ (WebSocket incluido).
//   python agente/relay.py &
//   node mcp/fnf-mcp.js            (lo arranca tu cliente MCP por stdio)
// Token: variable FNF_TOKEN o el archivo ~/.fnf-agent/token que deja el relay. Nunca lo pongas en la config del repo.
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const URL_RELAY = process.env.FNF_RELAY || "ws://127.0.0.1:8765";
let ws = null;
let conectando = null;
let ultimoEstado = null;
let ultimoChart = null;
let ultimoResultado = null;
let capsJuego = [];
let ultimoError = null;
let rtt = null;
let nPing = 0;
const pings = new Map();

function leerToken() {
  if (process.env.FNF_TOKEN) return process.env.FNF_TOKEN;
  try { return fs.readFileSync(path.join(os.homedir(), ".fnf-agent", "token"), "utf8").trim(); } catch { return null; }
}

function rechazarPings(err) {
  for (const p of pings.values()) {
    clearTimeout(p.timer);
    p.mal(err);
  }
  pings.clear();
}

function conectar() {
  if (conectando) return conectando;
  if (ws && ws.readyState === 1) return Promise.resolve();
  const token = leerToken();
  if (!token) return Promise.reject(new Error("Falta el token del relay: define FNF_TOKEN o arranca agente/relay.py en este equipo."));

  conectando = new Promise((ok, mal) => {
    let resuelto = false;
    const resolver = () => {
      if (!resuelto) { resuelto = true; conectando = null; ok(); }
    };
    const rechazar = (err) => {
      if (!resuelto) { resuelto = true; conectando = null; mal(err); }
    };

    let socket;
    try {
      socket = new WebSocket(URL_RELAY);
    } catch (e) {
      rechazar(e);
      return;
    }
    ws = socket;

    const limpiar = (err) => {
      if (ws === socket) ws = null;
      rechazarPings(err);
      rechazar(err);
    };

    socket.onopen = () => socket.send(JSON.stringify({ type: "hello", role: "agent", name: "MCP", token, v: 2, caps: ["at", "ping"] }));
    socket.onerror = () => limpiar(new Error(`No pude conectar a ${URL_RELAY}. ¿Corre agente/relay.py?`));
    socket.onclose = () => limpiar(new Error(`Conexión cerrada con ${URL_RELAY}.`));
    socket.onmessage = (ev) => {
      const m = JSON.parse(ev.data);
      if (m.type === "welcome" || m.type === "peers") capsJuego = m.game?.caps || [];
      if (m.type === "welcome") resolver();
      if (m.type === "error") {
        ultimoError = m.error;
        if (!resuelto) {
          limpiar(new Error(`El relay dijo: ${m.error}`));
          try { socket.close(); } catch { /* ok */ }
        }
      }
      if (m.type === "ping" && socket.readyState === 1) socket.send(JSON.stringify({ type: "pong", id: m.id, sent: m.sent, to_id: m.from_id }));
      if (m.type === "pong" && pings.has(m.id)) {
        const p = pings.get(m.id);
        pings.delete(m.id);
        clearTimeout(p.timer);
        rtt = performance.now() - p.inicio;
        p.ok(rtt);
      }
      if (m.type === "state") ultimoEstado = m;
      if (m.type === "chart") { ultimoChart = m; ultimoResultado = null; }
      if (m.type === "result") ultimoResultado = m;
    };
  });
  return conectando;
}

const texto = (obj) => ({ content: [{ type: "text", text: typeof obj === "string" ? obj : JSON.stringify(obj) }] });
const server = new McpServer({ name: "fnf-agent", version: "4.2.0" });

server.tool("juego_estado", "Último estado del juego: tiempo, próximas notas, vida, puntos y resultado.", {}, async () => {
  await conectar();
  return texto({ estado: ultimoEstado, resultado: ultimoResultado, hayChart: !!ultimoChart, capsJuego, latenciaMs: rtt });
});

server.tool("juego_chart", "Notas que debe tocar el jugador en la canción actual (t en ms, lane 0-3, l = duración de nota larga).", {}, async () => {
  await conectar();
  return texto(ultimoChart || "Todavía no empezó ninguna canción con 'IA externa'.");
});

server.tool("juego_tecla", "Pulsar o soltar un carril (0 izquierda, 1 abajo, 2 arriba, 3 derecha). Con `at` (ms de la canción) la tecla cuenta en ese instante exacto aunque llegue antes.",
  { lane: z.number().int().min(0).max(3), down: z.boolean(), at: z.number().optional(), why: z.string().max(120).optional() },
  async ({ lane, down, at, why }) => {
    await conectar();
    ws.send(JSON.stringify({ type: "key", lane, down, ...(at != null && capsJuego.includes("at") ? { at } : {}), why: why || "MCP" }));
    return texto(at != null && !capsJuego.includes("at") ? "ok (el juego es v1: se ignoró at)" : "ok");
  });

server.tool("juego_latencia", "Mide la ida y vuelta (ms) con el juego mediante ping/pong.", {}, async () => {
  await conectar();
  const id = `mcp${++nPing}-${Date.now()}`;
  const medido = await new Promise((ok, mal) => {
    const timer = setTimeout(() => {
      pings.delete(id);
      ok(null);
    }, 1500);
    pings.set(id, { inicio: performance.now(), ok, mal, timer });
    ws.send(JSON.stringify({ type: "ping", id, sent: performance.now() }));
  });
  return texto(medido == null
    ? "Sin respuesta del juego (¿hay una partida con IA externa?)"
    : { latenciaMs: Math.round(medido) });
});

server.tool("juego_pensar", "Mostrar un pensamiento en el panel de la IA del juego.", { texto: z.string().max(200) }, async ({ texto: t }) => {
  await conectar();
  ws.send(JSON.stringify({ type: "think", text: t }));
  return texto("ok");
});

await server.connect(new StdioServerTransport());
