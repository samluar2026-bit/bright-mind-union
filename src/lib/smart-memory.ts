export type SmartMemory = { id: string; userId: string; content: string; created_at: string };
export type SmartMemorySnapshot = { enabled: boolean; memories: SmartMemory[] };

type SettingRow = { userId: string; enabled: boolean };
const DB_NAME = "bright-smart-memory";
const DB_VERSION = 1;
const CHANGE_EVENT = "bright-smart-memory-changed";
const MAX_MEMORIES = 30;
const BLOCKED = /(?:password|contrase(?:ñ|n)a|clave|token|api[ _-]?key|secret|tarjeta|cuenta bancaria|n[uú]mero de cuenta|dni|documento de identidad|pasaporte|direcci[oó]n|domicilio|tel[eé]fono|correo electr[oó]nico|email|ubicaci[oó]n exacta|diagn[oó]stico|enfermedad|medicaci[oó]n|tratamiento|salud|terapia|depresi[oó]n|ansiedad|religi[oó]n|iglesia|pecado|pol[ií]tica|partido pol[ií]tico|orientaci[oó]n sexual|vida sexual|edad|cumpleaños|colegio|escuela|familia|padre|madre|hermano|hermana)/i;

let databasePromise: Promise<IDBDatabase> | null = null;

function openDatabase(): Promise<IDBDatabase> {
  if (typeof indexedDB === "undefined") return Promise.reject(new Error("Este navegador no ofrece IndexedDB."));
  if (databasePromise) return databasePromise;
  databasePromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains("settings")) db.createObjectStore("settings", { keyPath: "userId" });
      if (!db.objectStoreNames.contains("memories")) {
        const store = db.createObjectStore("memories", { keyPath: "id" });
        store.createIndex("byUserId", "userId", { unique: false });
      }
    };
    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => { db.close(); databasePromise = null; };
      resolve(db);
    };
    request.onerror = () => { databasePromise = null; reject(request.error ?? new Error("No se pudo abrir la base local de memoria.")); };
    request.onblocked = () => { databasePromise = null; reject(new Error("La base local de memoria está bloqueada por otra pestaña.")); };
  });
  return databasePromise;
}

function requestValue<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Falló una operación de IndexedDB."));
  });
}

function transactionDone(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onabort = () => reject(transaction.error ?? new Error("La transacción local fue cancelada."));
    transaction.onerror = () => reject(transaction.error ?? new Error("Falló la transacción local."));
  });
}

function notifyChanged(userId: string) {
  if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent(CHANGE_EVENT, { detail: { userId } }));
}

function normalize(value: string) {
  return value.toLocaleLowerCase().replace(/\s+/g, " ").replace(/[.!?]+$/, "").trim();
}

export function isSafeSmartMemory(value: unknown): value is string {
  return typeof value === "string" && value.trim().length >= 8 && value.trim().length <= 240 && !BLOCKED.test(value);
}

export async function getSmartMemorySnapshot(userId: string): Promise<SmartMemorySnapshot> {
  const db = await openDatabase();
  const tx = db.transaction(["settings", "memories"], "readonly");
  const done = transactionDone(tx);
  const settingRequest = tx.objectStore("settings").get(userId);
  const memoriesRequest = tx.objectStore("memories").index("byUserId").getAll(IDBKeyRange.only(userId));
  const [setting, memories] = await Promise.all([
    requestValue(settingRequest) as Promise<SettingRow | undefined>,
    requestValue(memoriesRequest) as Promise<SmartMemory[]>,
  ]);
  await done;
  return {
    enabled: setting?.enabled === true,
    memories: (memories ?? []).sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, MAX_MEMORIES),
  };
}

export async function setSmartMemoryEnabled(userId: string, enabled: boolean): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction("settings", "readwrite");
  const done = transactionDone(tx);
  tx.objectStore("settings").put({ userId, enabled } satisfies SettingRow);
  await done;
  notifyChanged(userId);
}

export async function addSmartMemories(userId: string, candidates: unknown[]): Promise<number> {
  const snapshot = await getSmartMemorySnapshot(userId);
  const known = new Set(snapshot.memories.map((item) => normalize(item.content)));
  const additions: SmartMemory[] = [];
  for (const candidate of candidates) {
    if (!isSafeSmartMemory(candidate)) continue;
    const content = candidate.trim();
    const key = normalize(content);
    if (known.has(key)) continue;
    known.add(key);
    additions.push({ id: crypto.randomUUID(), userId, content, created_at: new Date().toISOString() });
    if (additions.length >= 3) break;
  }
  if (!additions.length) return 0;
  const combined = [...additions, ...snapshot.memories].sort((a, b) => b.created_at.localeCompare(a.created_at));
  const keepIds = new Set(combined.slice(0, MAX_MEMORIES).map((item) => item.id));
  const db = await openDatabase();
  const tx = db.transaction("memories", "readwrite");
  const done = transactionDone(tx);
  const store = tx.objectStore("memories");
  for (const item of additions) store.put(item);
  for (const item of snapshot.memories) if (!keepIds.has(item.id)) store.delete(item.id);
  await done;
  notifyChanged(userId);
  return additions.length;
}

export async function deleteSmartMemory(userId: string, id: string): Promise<void> {
  const snapshot = await getSmartMemorySnapshot(userId);
  if (!snapshot.memories.some((item) => item.id === id)) return;
  const db = await openDatabase();
  const tx = db.transaction("memories", "readwrite");
  const done = transactionDone(tx);
  tx.objectStore("memories").delete(id);
  await done;
  notifyChanged(userId);
}

export async function deleteAllSmartMemories(userId: string): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction("memories", "readwrite");
  const done = transactionDone(tx);
  const store = tx.objectStore("memories");
  const cursorRequest = store.index("byUserId").openKeyCursor(IDBKeyRange.only(userId));
  cursorRequest.onsuccess = () => {
    const cursor = cursorRequest.result;
    if (!cursor) return;
    store.delete(cursor.primaryKey);
    cursor.continue();
  };
  await done;
  notifyChanged(userId);
}

export function subscribeToSmartMemory(userId: string, callback: () => void) {
  if (typeof window === "undefined") return () => undefined;
  const listener = (event: Event) => {
    if ((event as CustomEvent<{ userId?: string }>).detail?.userId === userId) callback();
  };
  window.addEventListener(CHANGE_EVENT, listener);
  return () => window.removeEventListener(CHANGE_EVENT, listener);
}
