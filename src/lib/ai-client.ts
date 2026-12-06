import { supabase } from "@/integrations/supabase/client";
import { recordAiOperationDiagnostic, recordClientMemoryDiagnostic, recordClientNetworkDiagnostic } from "@/lib/client-error-logs";
import { addSmartMemories, getSmartMemorySnapshot } from "@/lib/smart-memory";

export type AiStatus = "idle" | "connecting" | "reading" | "digesting" | "searching" | "video" | "generating" | "switching" | "waiting" | "done" | "error";
export type Source = { title: string; url: string; id?: string; imageUrl?: string; originalImageUrl?: string; license?: string; storagePath?: string };
export type Step = { id: string; kind: "search" | "read" | "digest" | "image_search" | "image_create" | "video" | "create_web" | "edit_web" | "agent" | "music" | "message_form"; label: string; state: "run" | "ok" | "fail"; at?: number; reason?: string };

export type AiRequest = {
  mode: "chat" | "tool";
  call?: boolean;
  messages?: { role: "user" | "assistant"; content: string; images?: string[]; docs?: { name: string; text: string }[] }[];
  model?: string;
  temperature?: number;
  language?: string;
  webSearch?: boolean;
  instructions?: string;
  resumeReact?: boolean;
  tool?: { slug: string; values: Record<string, string>; documentText?: string; images?: string[] };
};

export type AiHandlers = {
  onDelta: (text: string) => void;
  onReasoning?: (text: string) => void;
  onStatus?: (s: AiStatus, info?: { model?: string; detail?: string; retryIn?: number }) => void;
  onModel?: (model: string) => void;
  onSources?: (s: Source[]) => void;
  onStep?: (s: Step) => void;
  onQuotaWarning?: (provider: string) => void;
  onProviderFallback?: (provider: string, code: string) => void;
  onReset?: () => void;
};

export class AiError extends Error {
  constructor(public code: string, message: string) {
    super(message);
  }
}

const wait = (ms: number, signal: AbortSignal) =>
  new Promise<void>((resolve) => {
    const t = setTimeout(resolve, ms);
    signal.addEventListener("abort", () => {
      clearTimeout(t);
      resolve();
    });
  });

/**
 * Streams an AI answer. If the provider quota runs out or the connection drops, it keeps the
 * "preparing" state, waits, and resumes from exactly where the answer stopped, until done or cancelled.
 */
export async function streamAi(req: AiRequest, h: AiHandlers, signal: AbortSignal): Promise<{ text: string; model?: string | undefined; sources: Source[] }> {
  let text = "";
  let model: string | undefined;
  let sources: Source[] = [];
  let attempt = 0;
  let resumeReact = false;
  let providerFallbackNotified = false;
  const activeSteps = new Map<string, { kind: Step["kind"]; label: string; startedAt: number; timer: ReturnType<typeof setTimeout> }>();
  const STEP_STALL_MS = 120_000;
  const finishActiveSteps = (reason: string, state: "fail" | "warning" = "fail") => {
    for (const [id, active] of activeSteps) {
      clearTimeout(active.timer);
      activeSteps.delete(id);
      const durationMs = Date.now() - active.startedAt;
      recordAiOperationDiagnostic({ operation: active.label, state: state === "fail" ? "failed" : "warning", durationMs, reason, code: state === "fail" ? "missing_terminal_event" : "operation_interrupted" });
      if (state === "fail") h.onStep?.({ id, kind: active.kind, label: active.label, state: "fail", reason });
    }
  };
  const requestStartedAt = Date.now();
  recordAiOperationDiagnostic({ operation: "Solicitud de IA", state: "started" });
  h.onStatus?.("connecting");

  while (!signal.aborted) {
    const { data } = await supabase.auth.getSession();
    const session = data.session;
    const token = session?.access_token;
    if (!session || !token) throw new AiError("unauthorized", "Inicia sesión para usar la IA.");
    const memoryUserId = session.user.id;
    let memoryEnabledForRequest = false;
    let memoryPayload: { enabled: boolean; memories: string[] } | undefined;
    if (req.mode === "chat" && !req.call && !(session.user as { is_anonymous?: boolean }).is_anonymous) {
      try {
        const snapshot = await getSmartMemorySnapshot(memoryUserId);
        memoryEnabledForRequest = snapshot.enabled;
        memoryPayload = { enabled: snapshot.enabled, memories: snapshot.enabled ? snapshot.memories.map((item) => item.content) : [] };
      } catch (cause) {
        const message = cause instanceof Error ? cause.message : "No se pudo leer IndexedDB.";
        recordClientMemoryDiagnostic({
          operation: "Leer memoria para contexto de IA",
          level: "error",
          message,
          reason: "La conversación seguirá sin recuerdos porque IndexedDB no pudo leerse.",
          code: "INDEXEDDB_CONTEXT_READ_FAILED",
        });
      }
    }

    let res: Response;
    try {
      res = await fetch("/api/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ ...req, ...(memoryPayload ? { memory: memoryPayload } : {}), resumePartial: text || undefined, resumeReact }),
        signal,
      });
    } catch (e) {
      if (signal.aborted) {
        finishActiveSteps("La solicitud fue cancelada durante la conexión.", "warning");
        break;
      }
      if (req.call) throw new AiError("call_connection", "La conexión de la llamada se interrumpió.");
      attempt++;
      h.onStatus?.("waiting", { retryIn: Math.min(5 * attempt, 30) });
      await wait(Math.min(5000 * attempt, 30_000), signal);
      continue;
    }

    if (!res.ok || !res.body) {
      let payload: { error?: string; message?: string } = {};
      try {
        payload = await res.json();
      } catch {
        /* not json */
      }
      recordAiOperationDiagnostic({ operation: "Respuesta HTTP de /api/ai", state: "failed", reason: payload.message ?? "El servidor respondió HTTP " + res.status + ".", code: payload.error ?? "http_" + res.status });
      if (req.call) throw new AiError(payload.error ?? `http_${res.status}`, payload.message ?? `Error ${res.status}`);
      if (res.status >= 500 && payload.error !== "not_configured" && payload.error !== "provider_disabled") {
        attempt++;
        h.onStatus?.("waiting", { retryIn: Math.min(5 * attempt, 30) });
        await wait(Math.min(5000 * attempt, 30_000), signal);
        continue;
      }
      throw new AiError(payload.error ?? `http_${res.status}`, payload.message ?? `Error ${res.status}`);
    }

    const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
    let buf = "";
    let finished = false;
    let pausedFor = 0;
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buf += value;
        let i: number;
        while ((i = buf.indexOf("\n")) >= 0) {
          const line = buf.slice(0, i).trim();
          buf = buf.slice(i + 1);
          if (!line) continue;
          let ev: Record<string, any>;
          try {
            ev = JSON.parse(line);
          } catch {
            continue;
          }
          switch (ev["type"]) {
            case "provider_fallback":
              if (!providerFallbackNotified) {
                providerFallbackNotified = true;
                const provider = String(ev["provider"] ?? "Gemini");
                const code = String(ev["code"] ?? "203");
                recordAiOperationDiagnostic({
                  operation: "Cambio al proveedor de respaldo",
                  state: "warning",
                  reason: "Groq no pudo completar esta solicitud y Bright cambió a Gemini. Algunas herramientas, incluida la búsqueda web, pueden no estar disponibles.",
                  code,
                });
                h.onProviderFallback?.(provider, code);
              }
              break;
            case "reset":
              text = "";
              model = undefined;
              sources = [];
              resumeReact = false;
              finishActiveSteps("La respuesta se reinició al detectar que Gemini no puede realizar la búsqueda web solicitada.", "warning");
              h.onReset?.();
              break;
            case "delta":
              text += ev["text"];
              h.onDelta(ev["text"]);
              break;
            case "reasoning":
              h.onReasoning?.(ev["text"]);
              break;
            case "status":
              if (req.call && ev["state"] === "waiting") throw new AiError("call_unavailable", "Los modelos no pudieron completar la llamada.");
              h.onStatus?.(ev["state"], { model: ev["model"], detail: ev["detail"], retryIn: ev["retryIn"] });
              break;
            case "model":
              model = ev["model"];
              recordAiOperationDiagnostic({ operation: "Modelo IA " + String(ev["model"]), state: "completed" });
              h.onModel?.(ev["model"]);
              h.onStatus?.("generating", { model: ev["model"] });
              break;
            case "step": {
              if (ev["kind"] === "create_web" || ev["kind"] === "edit_web") resumeReact = true;
              const id = String(ev["id"]);
              const kind = String(ev["kind"]) as Step["kind"];
              const label = String(ev["label"] ?? "Operación de IA");
              const state = ev["state"] === "ok" || ev["state"] === "fail" ? ev["state"] : "run";
              const reason = typeof ev["reason"] === "string" ? ev["reason"] : undefined;
              if (state === "run") {
                const previous = activeSteps.get(id);
                if (previous) clearTimeout(previous.timer);
                const startedAt = Date.now();
                const timer = setTimeout(() => {
                  const current = activeSteps.get(id);
                  if (current?.startedAt === startedAt) {
                    recordAiOperationDiagnostic({
                      operation: label,
                      state: "stalled",
                      durationMs: Date.now() - startedAt,
                      reason: "La operación sigue abierta y no ha emitido un resultado final después de 120 segundos. Se está vigilando; esto no confirma por sí solo que haya fallado.",
                      code: "operation_timeout_warning",
                    });
                  }
                }, STEP_STALL_MS);
                activeSteps.set(id, { kind, label, startedAt, timer });
                recordAiOperationDiagnostic({ operation: label, state: "started" });
              } else {
                const active = activeSteps.get(id);
                if (active) {
                  clearTimeout(active.timer);
                  activeSteps.delete(id);
                }
                recordAiOperationDiagnostic({
                  operation: label,
                  state: state === "ok" ? "completed" : "failed",
                  durationMs: active ? Date.now() - active.startedAt : undefined,
                  reason,
                  code: state === "fail" ? "operation_failed" : undefined,
                });
              }
              h.onStep?.({ id, kind, label, state, ...(reason ? { reason } : {}) });
              break;
            }
            case "sources":
              sources = ev["sources"];
              h.onSources?.(sources);
              break;
            case "memory_candidates":
              if (memoryEnabledForRequest && Array.isArray(ev["memories"])) {
                try {
                  const latestMemoryState = await getSmartMemorySnapshot(memoryUserId);
                  if (!latestMemoryState.enabled) break;
                  const saved = await addSmartMemories(memoryUserId, ev["memories"]);
                  if (saved > 0) recordClientMemoryDiagnostic({
                    operation: "Guardar recuerdos automáticos",
                    level: "info",
                    message: `Se guardaron ${saved} recuerdo(s) nuevo(s) en IndexedDB.`,
                    code: "MEMORY_CANDIDATES_SAVED",
                  });
                } catch (cause) {
                  const message = cause instanceof Error ? cause.message : "Error desconocido de IndexedDB.";
                  recordClientMemoryDiagnostic({
                    operation: "Guardar recuerdos automáticos",
                    level: "error",
                    message,
                    reason: "La IA encontró recuerdos, pero el navegador no pudo guardarlos en IndexedDB.",
                    code: "INDEXEDDB_AUTO_SAVE_FAILED",
                  });
                }
              }
              break;
            case "memory_diagnostic":
              recordClientMemoryDiagnostic({
                operation: "Extraer recuerdos automáticos",
                level: "warning",
                message: String(ev["message"] ?? "No se pudieron extraer recuerdos."),
                reason: "La extracción automática de recuerdos falló; la respuesta principal de Bright no se interrumpió.",
                code: String(ev["code"] ?? "MEMORY_EXTRACTION_FAILED"),
              });
              break;
            case "done":
              model = ev["model"];
              finishActiveSteps("La respuesta terminó sin que la operación emitiera un evento final. La etapa se marca como incompleta para que no quede oculta.", "fail");
              recordAiOperationDiagnostic({ operation: "Respuesta de IA", state: "completed", durationMs: Date.now() - requestStartedAt });
              finished = true;
              break;
            case "paused":
              if (req.call) throw new AiError("call_paused", "La respuesta de voz no pudo completarse.");
              pausedFor = Number(ev["retryIn"] ?? 15);
              break;
            case "quota_warning":
              h.onQuotaWarning?.(String(ev["provider"] ?? "un proveedor"));
              break;
            case "error":
              finishActiveSteps(String(ev["message"] ?? "La solicitud terminó con un error."), "fail");
              recordAiOperationDiagnostic({ operation: "Respuesta de IA", state: "failed", durationMs: Date.now() - requestStartedAt, reason: String(ev["message"] ?? "El servidor informó un error."), code: String(ev["code"] ?? "server_error") });
              throw new AiError(ev["code"], ev["message"]);
          }
        }
      }
    } catch (e) {
      if (e instanceof AiError) throw e;
      if (signal.aborted) {
        finishActiveSteps("La solicitud fue cancelada durante la lectura del flujo.", "warning");
        break;
      }
      const detail = e instanceof Error ? `${e.name}: ${e.message}` : String(e);
      recordClientNetworkDiagnostic(`La lectura del flujo /api/ai se interrumpió después de iniciar la respuesta. ${detail}; caracteresRecibidos=${text.length}; intento=${attempt + 1}`, "error", "/api/ai");
      recordAiOperationDiagnostic({ operation: "Flujo de respuesta IA", state: "warning", durationMs: Date.now() - requestStartedAt, reason: detail, code: "stream_interrupted" });
      if (req.call) throw new AiError("call_stream_interrupted", "La respuesta de voz se interrumpió.");
      pausedFor = 5; // connection dropped: resume
    }
    if (finished) {
      h.onStatus?.("done");
      return { text, model, sources };
    }
    if (signal.aborted) {
      finishActiveSteps("La operación fue cancelada por la señal de la solicitud.", "warning");
      recordAiOperationDiagnostic({ operation: "Solicitud de IA", state: "warning", durationMs: Date.now() - requestStartedAt, reason: "La solicitud fue cancelada antes de completarse.", code: "request_aborted" });
      break;
    }
    if (activeSteps.size) {
      recordAiOperationDiagnostic({ operation: "Etapas de herramientas", state: "warning", reason: "El flujo terminó sin confirmación final de una o más operaciones. Bright intentará reanudar la respuesta.", code: "missing_step_confirmation" });
    }
    if (req.call) throw new AiError("call_incomplete", "La respuesta de voz terminó sin completarse.");
    // Quota exhausted everywhere or connection dropped: keep "preparing", wait and resume.
    h.onStatus?.("waiting", { retryIn: pausedFor || 10 });
    await wait((pausedFor || 10) * 1000, signal);
  }
  return { text, model, sources };
}

export function statusLabel(s: AiStatus, info?: { detail?: string | undefined }) {
  switch (s) {
    case "reading": {
      let host = "";
      try {
        host = info?.detail ? new URL(info.detail).hostname : "";
      } catch {
        /* not a URL */
      }
      return `Leyendo la página ${host}…`;
    }
    case "digesting": {
      const m = info?.detail?.match(/(\d+)\/(\d+)/);
      if (!m) return "Leyendo todo el contenido…";
      return info?.detail?.startsWith("combinando") ? `Uniendo lo leído… ${m[1]} de ${m[2]}` : `Leyendo todo el contenido… parte ${Math.min(Number(m[1]) + 1, Number(m[2]))} de ${m[2]}`;
    }
    case "searching":
      return "Buscando en la web…";
    case "video":
      return "Viendo vídeo…";
    case "connecting":
    case "switching":
    case "waiting":
    case "generating":
      return "Preparando la respuesta…";
    default:
      return "";
  }
}
