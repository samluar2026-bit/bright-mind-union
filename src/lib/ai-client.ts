import { supabase } from "@/integrations/supabase/client";
import { recordClientNetworkDiagnostic } from "@/lib/client-error-logs";

export type AiStatus = "idle" | "connecting" | "reading" | "digesting" | "searching" | "video" | "generating" | "switching" | "waiting" | "done" | "error";
export type Source = { title: string; url: string; id?: string; imageUrl?: string; originalImageUrl?: string; license?: string; storagePath?: string };
export type Step = { id: string; kind: "search" | "read" | "digest" | "image_search" | "image_create" | "video" | "create_web" | "edit_web" | "agent" | "music"; label: string; state: "run" | "ok" | "fail"; at?: number };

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
  h.onStatus?.("connecting");

  while (!signal.aborted) {
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    if (!token) throw new AiError("unauthorized", "Inicia sesión para usar la IA.");

    let res: Response;
    try {
      res = await fetch("/api/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ ...req, resumePartial: text || undefined, resumeReact }),
        signal,
      });
    } catch (e) {
      if (signal.aborted) break;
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
              h.onModel?.(ev["model"]);
              h.onStatus?.("generating", { model: ev["model"] });
              break;
            case "step":
              if (ev["kind"] === "create_web" || ev["kind"] === "edit_web") resumeReact = true;
              h.onStep?.({ id: String(ev["id"]), kind: ev["kind"], label: String(ev["label"] ?? ""), state: ev["state"] });
              break;
            case "sources":
              sources = ev["sources"];
              h.onSources?.(sources);
              break;
            case "done":
              model = ev["model"];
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
              throw new AiError(ev["code"], ev["message"]);
          }
        }
      }
    } catch (e) {
      if (e instanceof AiError) throw e;
      if (signal.aborted) break;
      const detail = e instanceof Error ? `${e.name}: ${e.message}` : String(e);
      recordClientNetworkDiagnostic(`La lectura del flujo /api/ai se interrumpió después de iniciar la respuesta. ${detail}; caracteresRecibidos=${text.length}; intento=${attempt + 1}`, "error", "/api/ai");
      if (req.call) throw new AiError("call_stream_interrupted", "La respuesta de voz se interrumpió.");
      pausedFor = 5; // connection dropped: resume
    }
    if (finished) {
      h.onStatus?.("done");
      return { text, model, sources };
    }
    if (signal.aborted) break;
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
