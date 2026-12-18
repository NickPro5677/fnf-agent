// Biblioteca local de canciones propias (IndexedDB).
// Los MP3/charts no salen del dispositivo: solo se guardan en este origen.

const DB_NOMBRE = "fnf-biblioteca";
const DB_VER = 1;
const STORE = "canciones";

/**
 * @typedef {{
 *   id: string,
 *   titulo: string,
 *   bpm: number,
 *   chart: object,
 *   audioNombre: string,
 *   audioMime: string,
 *   audioBlob: Blob,
 *   creado: number,
 *   actualizado: number,
 * }} EntradaBiblioteca
 */

function abrirDb() {
  return new Promise((resolve, reject) => {
    if (!globalThis.indexedDB) {
      reject(new Error("Este navegador no tiene IndexedDB"));
      return;
    }
    const req = indexedDB.open(DB_NOMBRE, DB_VER);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) {
        const store = db.createObjectStore(STORE, { keyPath: "id" });
        store.createIndex("actualizado", "actualizado");
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error("No se pudo abrir la biblioteca"));
  });
}

/** @param {(store: IDBObjectStore) => IDBRequest} fn */
async function conStore(modo, fn) {
  const db = await abrirDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, modo);
    const store = tx.objectStore(STORE);
    const req = fn(store);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error("Error en la biblioteca"));
    tx.oncomplete = () => db.close();
  });
}

/** Id corto estable a partir del nombre + tamaño + tiempo (único en la práctica). */
export function nuevoId(nombre = "") {
  const base = `${nombre}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  let h = 2166136261;
  for (let i = 0; i < base.length; i++) {
    h ^= base.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `loc-${(h >>> 0).toString(16)}`;
}

/**
 * Lista entradas sin el blob de audio (para pintar el menú).
 * @returns {Promise<Omit<EntradaBiblioteca, "audioBlob">[]>}
 */
export async function listar() {
  const todas = await conStore("readonly", (s) => s.getAll());
  return (todas || [])
    .map(({ audioBlob: _a, ...rest }) => rest)
    .sort((a, b) => (b.actualizado || 0) - (a.actualizado || 0));
}

/** @param {string} id @returns {Promise<EntradaBiblioteca|undefined>} */
export async function obtener(id) {
  return conStore("readonly", (s) => s.get(id));
}

/**
 * Guarda o actualiza una canción (chart + audio).
 * @param {{
 *   id?: string,
 *   titulo: string,
 *   bpm: number,
 *   chart: object,
 *   audioBlob: Blob,
 *   audioNombre?: string,
 *   audioMime?: string,
 * }} entrada
 * @returns {Promise<EntradaBiblioteca>}
 */
export async function guardar(entrada) {
  if (!entrada?.chart || !entrada?.audioBlob) throw new Error("Faltan chart o audio");
  const ahora = Date.now();
  const prev = entrada.id ? await obtener(entrada.id) : null;
  /** @type {EntradaBiblioteca} */
  const row = {
    id: entrada.id || nuevoId(entrada.titulo || entrada.audioNombre || "tema"),
    titulo: (entrada.titulo || prev?.titulo || "Sin título").trim() || "Sin título",
    bpm: Number(entrada.bpm) || Number(entrada.chart?.bpm) || 120,
    chart: entrada.chart,
    audioNombre: entrada.audioNombre || prev?.audioNombre || "audio.mp3",
    audioMime: entrada.audioMime || entrada.audioBlob.type || prev?.audioMime || "audio/mpeg",
    audioBlob: entrada.audioBlob,
    creado: prev?.creado || ahora,
    actualizado: ahora,
  };
  await conStore("readwrite", (s) => s.put(row));
  return row;
}

/** @param {string} id */
export async function borrar(id) {
  await conStore("readwrite", (s) => s.delete(id));
}
