import { supabase } from "@/integrations/supabase/client";

export type SmartMemory = { id: string; userId: string; content: string; created_at: string };
export type SmartMemorySnapshot = { enabled: boolean; memories: SmartMemory[] };

const CHANGE_EVENT = "bright-smart-memory-changed";
const MAX_MEMORIES = 30;
const BLOCKED = /(?:password|contrase(?:ñ|n)a|clave|token|api[ _-]?key|secret|tarjeta|cuenta bancaria|n[uú]mero de cuenta|dni|documento de identidad|pasaporte|direcci[oó]n|domicilio|tel[eé]fono|correo electr[oó]nico|email|ubicaci[oó]n exacta|diagn[oó]stico|enfermedad|medicaci[oó]n|tratamiento|salud|terapia|depresi[oó]n|ansiedad|religi[oó]n|iglesia|pecado|pol[ií]tica|partido pol[ií]tico|orientaci[oó]n sexual|vida sexual|edad|cumpleaños|colegio|escuela|familia|padre|madre|hermano|hermana)/i;

function normalize(value: string) {
  return value.toLocaleLowerCase().replace(/\s+/g, " ").replace(/[.!?]+$/, "").trim();
}

function notifyChanged(userId: string) {
  if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent(CHANGE_EVENT, { detail: { userId } }));
}

function throwOnError(error: { message: string } | null) {
  if (error) throw new Error(error.message);
}

export function isSafeSmartMemory(value: unknown): value is string {
  return typeof value === "string" && value.trim().length >= 8 && value.trim().length <= 240 && !BLOCKED.test(value);
}

export async function getSmartMemorySnapshot(userId: string): Promise<SmartMemorySnapshot> {
  const [settingResult, memoriesResult] = await Promise.all([
    supabase.from("user_memory_settings").select("enabled").eq("user_id", userId).maybeSingle(),
    supabase.from("user_memories").select("id,user_id,content,created_at").eq("user_id", userId).order("created_at", { ascending: false }).limit(MAX_MEMORIES),
  ]);
  throwOnError(settingResult.error);
  throwOnError(memoriesResult.error);
  return {
    enabled: settingResult.data?.enabled === true,
    memories: (memoriesResult.data ?? []).map((item) => ({
      id: item.id,
      userId: item.user_id,
      content: item.content,
      created_at: item.created_at,
    })),
  };
}

export async function setSmartMemoryEnabled(userId: string, enabled: boolean): Promise<void> {
  const { error } = await supabase.from("user_memory_settings").upsert(
    { user_id: userId, enabled, updated_at: new Date().toISOString() },
    { onConflict: "user_id" },
  );
  throwOnError(error);
  notifyChanged(userId);
}

export async function addSmartMemories(userId: string, candidates: unknown[]): Promise<number> {
  const snapshot = await getSmartMemorySnapshot(userId);
  const known = new Set(snapshot.memories.map((item) => normalize(item.content)));
  const additions: { user_id: string; content: string }[] = [];
  for (const candidate of candidates) {
    if (!isSafeSmartMemory(candidate)) continue;
    const content = candidate.trim();
    const key = normalize(content);
    if (known.has(key)) continue;
    known.add(key);
    additions.push({ user_id: userId, content });
    if (additions.length >= 3) break;
  }
  if (!additions.length) return 0;

  const { data, error } = await supabase.from("user_memories").insert(additions).select("id,user_id,content,created_at");
  throwOnError(error);
  const inserted = (data ?? []).map((item) => ({ id: item.id, userId: item.user_id, content: item.content, created_at: item.created_at }));
  const combined = [...inserted, ...snapshot.memories].sort((a, b) => b.created_at.localeCompare(a.created_at));
  const expiredIds = combined.slice(MAX_MEMORIES).map((item) => item.id);
  if (expiredIds.length) {
    const { error: cleanupError } = await supabase.from("user_memories").delete().eq("user_id", userId).in("id", expiredIds);
    throwOnError(cleanupError);
  }
  notifyChanged(userId);
  return inserted.length;
}

export async function deleteSmartMemory(userId: string, id: string): Promise<void> {
  const { error } = await supabase.from("user_memories").delete().eq("user_id", userId).eq("id", id);
  throwOnError(error);
  notifyChanged(userId);
}

export async function deleteAllSmartMemories(userId: string): Promise<void> {
  const { error } = await supabase.from("user_memories").delete().eq("user_id", userId);
  throwOnError(error);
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
