// Spectator WS + JSONL. El spectator solo mira; no manda teclas.
import fs from "node:fs";
import path from "node:path";

function origenMensaje(msg) {
  const tipo = msg.type;
  if (tipo === "welcome" || tipo === "peers" || tipo === "error") return "relay";
  if (msg.from === "relay") return "relay";
  if (tipo === "key" || tipo === "think") return "agent";
  if (tipo === "chart" || tipo === "state" || tipo === "judgement" || tipo === "result" || tipo === "config") return "game";
  if (tipo === "ping" || tipo === "pong") {
    return msg.from ? "agent" : "game";
  }
  return msg.from ? "agent" : "game";
}

/**
 * Conecta un spectator al relay y registra mensajes.
 * @returns {{ listo: Promise<void>, close: () => void, events: object[], offsets: number[], rttSamples: number[], writeJsonl: (file) => void }}
 */
export function conectarSpectator(url, token, { name = "fnf-bench" } = {}) {
  const events = [];
  const offsets = [];
  const rttSamples = [];
  const t0 = Date.now();
  const pendingPing = new Map(); // clave ("<origen>:<from_id>:<id>") → tWall

  const ws = new WebSocket(url);
  let abierto = false;
  let resuelto = false;

  const push = (dir, msg, extra = {}) => {
    const tSong = msg?.t ?? msg?.at ?? null;
    events.push({ tWall: Date.now() - t0, tSong, dir, msg, ...extra });
  };

  const listo = new Promise((ok, fail) => {
    const resolver = () => {
      if (!resuelto) {
        resuelto = true;
        clearTimeout(timer);
        ok();
      }
    };
    const rechazar = (err) => {
      if (!resuelto) {
        resuelto = true;
        clearTimeout(timer);
        fail(err);
      }
    };
    const timer = setTimeout(() => rechazar(new Error("spectator: timeout al conectar")), 15000);
    ws.addEventListener("open", () => {
      abierto = true;
      ws.send(JSON.stringify({
        type: "hello", role: "spectator", name, token, v: 2, caps: ["spectator"],
      }));
    });
    ws.addEventListener("message", (ev) => {
      let msg;
      try { msg = JSON.parse(String(ev.data)); } catch { return; }
      const tipo = msg.type;
      const dir = origenMensaje(msg);
      if (tipo === "welcome") {
        push(dir, msg);
        resolver();
        return;
      }
      if (tipo === "error") {
        push(dir, msg);
        if (!resuelto) rechazar(new Error(`spectator: ${msg.error || "error"}`));
        return;
      }
      push(dir, msg);

      if (tipo === "judgement" && msg.offset != null) {
        offsets.push(msg.offset);
        events.push({
          tWall: Date.now() - t0,
          tSong: msg.t ?? null,
          dir: "sys",
          juicio: { kind: msg.kind, offset: msg.offset, lane: msg.lane, note: msg.note },
        });
      }
      if (tipo === "ping" && msg.id != null && (dir === "game" || dir === "agent")) {
        const clave = `${dir}:${msg.from_id ?? ""}:${msg.id}`;
        pendingPing.set(clave, Date.now());
      }
      if (tipo === "pong" && msg.id != null && (dir === "game" || dir === "agent")) {
        const origenPing = dir === "game" ? "agent" : "game";
        let clave = `${origenPing}:${msg.to_id ?? ""}:${msg.id}`;
        if (!pendingPing.has(clave) && msg.to_id == null) {
          const sufijo = `:${msg.id}`;
          for (const k of pendingPing.keys()) {
            if (k.startsWith(`${origenPing}:`) && k.endsWith(sufijo)) {
              clave = k;
              break;
            }
          }
        }
        if (pendingPing.has(clave)) {
          const sent = pendingPing.get(clave);
          pendingPing.delete(clave);
          rttSamples.push(Date.now() - sent);
        }
      }
    });
    ws.addEventListener("error", () => {
      if (!resuelto) rechazar(new Error("spectator: error de red"));
    });
    ws.addEventListener("close", (ev) => {
      abierto = false;
      if (!resuelto) rechazar(new Error(`spectator: conexión cerrada (${ev.code})`));
    });
  });

  return {
    listo,
    events,
    offsets,
    rttSamples,
    close() {
      try { if (abierto || ws.readyState === 0) ws.close(); } catch { /* ok */ }
    },
    writeJsonl(file) {
      fs.mkdirSync(path.dirname(file), { recursive: true });
      const lines = events.map((e) => JSON.stringify(e));
      fs.writeFileSync(file, lines.join("\n") + (lines.length ? "\n" : ""));
    },
  };
}

/** Re-agrega métricas desde un JSONL de trace (solo juicios / result). */
export function metricasDesdeTrace(jsonlPath) {
  const texto = fs.readFileSync(jsonlPath, "utf8");
  const offsets = [];
  let result = null;
  let juicios = null;
  for (const line of texto.split("\n")) {
    if (!line.trim()) continue;
    const e = JSON.parse(line);
    if (e.juicio?.offset != null) offsets.push(e.juicio.offset);
    if (e.msg?.type === "judgement" && e.msg.offset != null && e.juicio == null) {
      offsets.push(e.msg.offset);
    }
    if (e.msg?.type === "result") {
      result = e.msg.resultado ?? e.msg.result ?? null;
      juicios = e.msg.juicios || e.msg.judgements || null;
      if (e.msg.accuracy != null && !e.msg.precision) {
        // v1-ish
      }
    }
  }
  return { offsets, result, juicios };
}
