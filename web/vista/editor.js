// Editor táctil de charts: timeline de 4 carriles, fácil de usar en el teléfono.
// Tap en un carril = añadir/quitar nota en el tiempo actual (cuantizado).
// No sustituye al juego: solo prepara el JSON v2 para la biblioteca.

import { cuantizarMs } from "../motor/charteo.js";

const FLECHAS = ["←", "↓", "↑", "→"];
const COLORES = ["var(--l0)", "var(--l1)", "var(--l2)", "var(--l3)"];

/**
 * @typedef {{
 *   chart: object,
 *   audioBlob: Blob,
 *   titulo?: string,
 *   onGuardar?: (chart: object) => void | Promise<void>,
 *   onCerrar?: () => void,
 *   traducir?: (k: string) => string,
 * }} EditorOpts
 */

export class EditorChart {
  /** @param {HTMLElement} raiz @param {EditorOpts} opts */
  constructor(raiz, opts) {
    this.raiz = raiz;
    this.opts = opts;
    this.chart = structuredClone(opts.chart);
    this.dif = "normal";
    if (!this.chart.notes) this.chart.notes = { easy: [], normal: [], hard: [] };
    for (const d of ["easy", "normal", "hard"]) {
      if (!Array.isArray(this.chart.notes[d])) this.chart.notes[d] = [];
    }
    this.t = 0;
    this.jugando = false;
    this.ctx = null;
    this.fuente = null;
    this.t0Audio = 0;
    this.t0Wall = 0;
    this.raf = 0;
    this.pxPorMs = 0.12;
    this._montar();
  }

  get bpm() { return Number(this.chart.bpm) || 120; }
  get offsetMs() { return Number(this.chart.offsetMs) || 0; }
  get notas() { return this.chart.notes[this.dif]; }
  set notas(v) { this.chart.notes[this.dif] = v; }

  _t(k, def) {
    return this.opts.traducir?.(k) ?? def ?? k;
  }

  _montar() {
    this.raiz.innerHTML = "";
    this.raiz.classList.add("editor");
    this.raiz.setAttribute("role", "dialog");
    this.raiz.setAttribute("aria-modal", "true");
    this.raiz.setAttribute("aria-label", this._t("editor-titulo", "Editor de chart"));

    const cab = document.createElement("header");
    cab.className = "editor-cab";
    cab.innerHTML = `
      <div class="editor-titulos">
        <strong class="editor-nombre"></strong>
        <small class="editor-meta"></small>
      </div>
      <button type="button" class="chip editor-cerrar" data-act="cerrar">✕</button>`;
    this.raiz.append(cab);
    this.elNombre = cab.querySelector(".editor-nombre");
    this.elMeta = cab.querySelector(".editor-meta");

    const tools = document.createElement("div");
    tools.className = "editor-tools";
    tools.innerHTML = `
      <button type="button" class="secundario" data-act="play">▶</button>
      <button type="button" class="secundario" data-act="menos">−1 beat</button>
      <button type="button" class="secundario" data-act="mas">+1 beat</button>
      <label class="editor-dif">${this._t("dificultad", "Dificultad")}
        <select data-act="dif">
          <option value="easy">Easy</option>
          <option value="normal" selected>Normal</option>
          <option value="hard">Hard</option>
        </select>
      </label>
      <button type="button" class="secundario" data-act="exportar">${this._t("exportar", "Exportar")}</button>
      <button type="button" class="jugar editor-guardar" data-act="guardar">${this._t("guardar", "Guardar")}</button>`;
    this.raiz.append(tools);
    this.btnPlay = tools.querySelector('[data-act="play"]');

    const pista = document.createElement("div");
    pista.className = "editor-pista";
    pista.innerHTML = `
      <div class="editor-carriles" aria-hidden="true">
        ${FLECHAS.map((f, i) => `<span style="color:${COLORES[i]}">${f}</span>`).join("")}
      </div>
      <div class="editor-scroll" tabindex="0">
        <canvas class="editor-lienzo" width="800" height="200"></canvas>
      </div>
      <div class="editor-pad" role="group" aria-label="${this._t("editor-pad", "Añadir nota")}">
        ${FLECHAS.map((f, i) => `<button type="button" class="tecla t${i}" data-lane="${i}" aria-label="${f}"><span>${f}</span></button>`).join("")}
      </div>`;
    this.raiz.append(pista);
    this.scroll = pista.querySelector(".editor-scroll");
    this.canvas = pista.querySelector(".editor-lienzo");
    this.ctx2d = this.canvas.getContext("2d");

    const ayuda = document.createElement("p");
    ayuda.className = "ayuda editor-ayuda";
    ayuda.textContent = this._t("editor-ayuda", "Toca una flecha para poner o quitar una nota en el tiempo actual. Arrastra la pista para moverte.");
    this.raiz.append(ayuda);

    this.raiz.addEventListener("click", (e) => this._click(e));
    tools.querySelector('[data-act="dif"]').addEventListener("change", (e) => {
      this.dif = e.target.value;
      this._actualizarCabecera();
      this._dibujar();
    });
    this.scroll.addEventListener("scroll", () => {
      if (!this.jugando) this.t = this.scroll.scrollLeft / this.pxPorMs;
      this._dibujar();
    }, { passive: true });
    this.canvas.addEventListener("pointerdown", (e) => this._tapPista(e));

    this._actualizarCabecera();
    this._redimensionar();
    this._dibujar();
    addEventListener("resize", this._onResize = () => { this._redimensionar(); this._dibujar(); });
  }

  _actualizarCabecera() {
    this.elNombre.textContent = this.chart.titulo || this.opts.titulo || "Sin título";
    const n = this.notas.filter((x) => x.d < 4).length;
    this.elMeta.textContent = `${this.bpm} BPM · ${n} ${this._t("notas", "notas")} · ${this.dif}`;
  }

  _duracionMs() {
    const chartDur = Number(this.chart.duracionMs) || 0;
    const last = this.notas.reduce((m, n) => Math.max(m, n.t + (n.l || 0)), 0);
    return Math.max(chartDur, last + 4000, 8000);
  }

  _redimensionar() {
    const w = Math.max(this.scroll.clientWidth, Math.ceil(this._duracionMs() * this.pxPorMs));
    const h = Math.max(160, Math.floor(this.scroll.clientHeight || 200));
    const dpr = Math.min(2, devicePixelRatio || 1);
    this.canvas.width = Math.floor(w * dpr);
    this.canvas.height = Math.floor(h * dpr);
    this.canvas.style.width = `${w}px`;
    this.canvas.style.height = `${h}px`;
    this.ctx2d.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.alto = h;
    this.ancho = w;
  }

  _dibujar() {
    const ctx = this.ctx2d;
    const { ancho, alto } = this;
    ctx.clearRect(0, 0, ancho, alto);
    const beat = 60000 / this.bpm;
    const laneH = alto / 4;

    // Fondo carriles
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = i % 2 ? "#141414" : "#101010";
      ctx.fillRect(0, i * laneH, ancho, laneH);
    }

    // Grid de beats
    ctx.strokeStyle = "#ffffff12";
    ctx.lineWidth = 1;
    for (let t = this.offsetMs; t < this._duracionMs(); t += beat) {
      const x = t * this.pxPorMs;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, alto);
      ctx.stroke();
    }
    // Medio beat
    ctx.strokeStyle = "#ffffff08";
    for (let t = this.offsetMs + beat / 2; t < this._duracionMs(); t += beat) {
      const x = t * this.pxPorMs;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, alto);
      ctx.stroke();
    }

    // Notas (solo jugador d 0-3 en el editor; rival se ve atenuado)
    for (const n of this.notas) {
      const lane = n.d % 4;
      const rival = n.d >= 4;
      const x = n.t * this.pxPorMs;
      const y = lane * laneH + 6;
      const h = laneH - 12;
      const w = Math.max(10, (n.l || 0) * this.pxPorMs + 10);
      ctx.globalAlpha = rival ? 0.35 : 1;
      ctx.fillStyle = ["#c47cff", "#3fd0ff", "#3ef08a", "#ff5c7a"][lane];
      ctx.beginPath();
      ctx.roundRect?.(x, y, w, h, 6);
      if (!ctx.roundRect) ctx.fillRect(x, y, w, h);
      else { ctx.fill(); }
      ctx.globalAlpha = 1;
    }

    // Playhead
    const px = this.t * this.pxPorMs;
    ctx.fillStyle = "#ff6600";
    ctx.fillRect(px - 1, 0, 2, alto);
  }

  async _asegurarAudio() {
    if (this.ctx) return;
    const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!AC) throw new Error("Sin Web Audio");
    this.ctx = new AC();
    const buf = await this.ctx.decodeAudioData(await this.opts.audioBlob.arrayBuffer());
    this.buffer = buf;
  }

  async _playToggle() {
    if (this.jugando) { this._pausar(); return; }
    await this._asegurarAudio();
    if (this.ctx.state === "suspended") await this.ctx.resume();
    this._pausar();
    const src = this.ctx.createBufferSource();
    src.buffer = this.buffer;
    src.connect(this.ctx.destination);
    const startAt = Math.max(0, this.t / 1000);
    src.start(0, startAt);
    this.fuente = src;
    this.t0Audio = startAt;
    this.t0Wall = this.ctx.currentTime;
    this.jugando = true;
    this.btnPlay.textContent = "⏸";
    src.onended = () => { if (this.jugando) this._pausar(); };
    const tick = () => {
      if (!this.jugando) return;
      this.t = (this.t0Audio + (this.ctx.currentTime - this.t0Wall)) * 1000;
      this.scroll.scrollLeft = this.t * this.pxPorMs - this.scroll.clientWidth * 0.25;
      this._dibujar();
      this.raf = requestAnimationFrame(tick);
    };
    this.raf = requestAnimationFrame(tick);
  }

  _pausar() {
    this.jugando = false;
    this.btnPlay.textContent = "▶";
    cancelAnimationFrame(this.raf);
    try { this.fuente?.stop(); } catch { /* */ }
    this.fuente = null;
  }

  _toggleNota(lane) {
    const t = cuantizarMs(this.t, this.bpm, 0.25, this.offsetMs);
    const notas = [...this.notas];
    const idx = notas.findIndex((n) => n.d === lane && Math.abs(n.t - t) < 1);
    if (idx >= 0) notas.splice(idx, 1);
    else notas.push({ t, d: lane });
    notas.sort((a, b) => a.t - b.t || a.d - b.d);
    this.notas = notas;
    this._actualizarCabecera();
    this._dibujar();
  }

  _tapPista(e) {
    const rect = this.canvas.getBoundingClientRect();
    const x = e.clientX - rect.left + this.scroll.scrollLeft;
    const y = e.clientY - rect.top;
    this.t = Math.max(0, x / this.pxPorMs);
    const lane = Math.min(3, Math.max(0, Math.floor(y / (rect.height / 4))));
    this._toggleNota(lane);
    this.scroll.scrollLeft = Math.max(0, this.t * this.pxPorMs - this.scroll.clientWidth * 0.25);
  }

  async _click(e) {
    const btn = e.target.closest("[data-act], [data-lane]");
    if (!btn) return;
    const act = btn.dataset.act;
    if (btn.dataset.lane != null) {
      this._toggleNota(+btn.dataset.lane);
      return;
    }
    const beat = 60000 / this.bpm;
    if (act === "play") await this._playToggle();
    else if (act === "menos") { this._pausar(); this.t = Math.max(0, this.t - beat); this.scroll.scrollLeft = this.t * this.pxPorMs; this._dibujar(); }
    else if (act === "mas") { this._pausar(); this.t += beat; this.scroll.scrollLeft = this.t * this.pxPorMs; this._dibujar(); }
    else if (act === "dif") { this.dif = btn.value; this._actualizarCabecera(); this._dibujar(); }
    else if (act === "exportar") this._exportar();
    else if (act === "guardar") await this._guardar();
    else if (act === "cerrar") this.cerrar();
  }

  _exportar() {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([JSON.stringify(this.chart, null, 1)], { type: "application/json" }));
    a.download = `${(this.chart.titulo || "chart").replace(/\s+/g, "-").toLowerCase()}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  async _guardar() {
    await this.opts.onGuardar?.(this.chart);
  }

  cerrar() {
    this._pausar();
    removeEventListener("resize", this._onResize);
    this.raiz.classList.remove("editor");
    this.raiz.innerHTML = "";
    this.opts.onCerrar?.();
  }
}
