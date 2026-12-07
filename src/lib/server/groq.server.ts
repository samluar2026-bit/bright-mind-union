/**
 * Groq engine with automatic model fallback.
 * - If a model runs out of quota (429) or fails transiently, the next model in the chain is used.
 * - If every model is exhausted, it waits (status "waiting") and retries, continuing exactly
 *   where the answer stopped. The client keeps showing "Preparando la respuesta…".
 */
const GROQ = "https://api.groq.com/openai/v1";
const GEMINI = "https://generativelanguage.googleapis.com/v1beta/openai";
/** Silent backup models, tried only after every Groq model; same prompt, so persona is unchanged. */
export const GEMINI_BACKUP = ["gemini-3.5-flash-lite", "gemini-flash-latest"];
const isGemini = (m: string) => m.startsWith("gemini-");

export type GroqContent = string | ({ type: "text"; text: string } | { type: "image_url"; image_url: { url: string } })[];
export type GroqMessage = { role: "system" | "user" | "assistant"; content: GroqContent };

export type EngineEvent =
  | { type: "status"; state: "connecting" | "reading" | "digesting" | "searching" | "generating" | "switching" | "waiting"; model?: string | undefined; detail?: string | undefined; retryIn?: number }
  | { type: "model"; model: string }
  | { type: "delta"; text: string }
  | { type: "reasoning"; text: string }
  | { type: "step"; id: string; kind: "search" | "read" | "digest" | "video"; label: string; state: "run" | "ok" | "fail" }
  | { type: "sources"; sources: { title: string; url: string }[] }
  | { type: "done"; model: string; usage: { in: number; out: number } }
  | { type: "paused"; retryIn: number; partialLength: number }
  | { type: "error"; code: string; message: string }
  | { type: "quota_warning"; provider: string }
  | { type: "provider_fallback"; provider: "Gemini"; code: "203" };

const cooldown = new Map<string, number>();
/** Tokens-per-minute limit reported by Groq for this key (updated from every response). */
let tpmLimit = 8000;
export const getTpmLimit = () => tpmLimit;
export function noteTpmLimit(n: number) {
  if (Number.isFinite(n) && n > 0) tpmLimit = n;
}
const PARTIAL_TAIL_CHARS = 6000;
let modelCache: { at: number; ids: Set<string> } | null = null;

export async function listGroqModels(apiKey: string): Promise<{ id: string; owned_by?: string; context_window?: number; active?: boolean }[]> {
  const res = await fetch(`${GROQ}/models`, { headers: { Authorization: `Bearer ${apiKey}` } });
  if (!res.ok) throw new Error(`Groq /models ${res.status}`);
  const json = (await res.json()) as { data?: { id: string; owned_by?: string; context_window?: number; active?: boolean }[] };
  const data = json.data ?? [];
  modelCache = { at: Date.now(), ids: new Set(data.filter((m) => m.active !== false).map((m) => m.id)) };
  return data;
}

async function availableIds(apiKey: string) {
  if (modelCache && Date.now() - modelCache.at < 10 * 60_000) return modelCache.ids;
  try {
    await listGroqModels(apiKey);
  } catch {
    return null;
  }
  return modelCache?.ids ?? null;
}

function parseRetryAfter(res: Response, body: string) {
  const h = res.headers.get("retry-after");
  if (h && !Number.isNaN(Number(h))) return Number(h) * 1000;
  const m = body.match(/try again in\s+(?:(\d+)m)?\s*(?:(\d+(?:\.\d+)?)s)?/i);
  if (m && (m[1] || m[2])) return (Number(m[1] ?? 0) * 60 + Number(m[2] ?? 0)) * 1000;
  return 20_000;
}

function sleep(ms: number, signal: AbortSignal) {
  return new Promise<void>((resolve) => {
    const t = setTimeout(resolve, ms);
    signal.addEventListener("abort", () => {
      clearTimeout(t);
      resolve();
    });
  });
}

function bodyFor(model: string, messages: GroqMessage[], temperature: number, search: boolean, extras: boolean, maxTokens: number, effort: "low" | "medium") {
  if (isGemini(model)) return { model, messages, stream: true, temperature, max_tokens: maxTokens };
  const body: Record<string, unknown> = { model, messages, stream: true, temperature, max_completion_tokens: maxTokens };
  const oss = model.startsWith("openai/gpt-oss");
  if (extras) {
    if (oss) {
      body["reasoning_effort"] = effort;
      body["include_reasoning"] = effort !== "low";
    } else if (model.startsWith("qwen/")) {
      body["reasoning_format"] = effort === "low" ? "hidden" : "parsed";
    }
  }
  if (search && oss) {
    body["tools"] = [{ type: "browser_search" }];
    body["tool_choice"] = "auto";
  }
  return body;
}

function collectSources(node: unknown, out: Map<string, string>) {
  if (!node || typeof node !== "object") return;
  if (Array.isArray(node)) {
    for (const n of node) collectSources(n, out);
    return;
  }
  const o = node as Record<string, unknown>;
  if (typeof o["url"] === "string" && /^https?:/.test(o["url"] as string)) {
    const title = (typeof o["title"] === "string" ? (o["title"] as string) : "").replace(/\s*[-–]\s*viewing lines.*$/i, "").trim();
    out.set(o["url"] as string, title || (o["url"] as string));
  }
  for (const v of Object.values(o)) if (v && typeof v === "object") collectSources(v, out);
}

export async function runEngine(opts: {
  apiKey: string;
  chain: string[];
  messages: GroqMessage[];
  temperature: number;
  search: boolean;
  partial?: string | undefined;
  signal: AbortSignal;
  emit: (e: EngineEvent) => void;
  waitBudgetMs?: number;
  maxTokens?: number;
  effort?: "low" | "medium";
  allowGeminiFallback?: boolean;
  notifyProviderFallback?: boolean;
}): Promise<{ ok: boolean; model?: string; usage?: { in: number; out: number }; text: string; error?: string; limit?: number; requested?: number }> {
  const { apiKey, messages, temperature, search, signal, emit } = opts;
  let partial = opts.partial ?? "";
  const ids = await availableIds(apiKey);
  const geminiKey = process.env["GEMINI_API_KEY"];
  let chain = [...opts.chain, ...(opts.allowGeminiFallback !== false && geminiKey ? GEMINI_BACKUP : [])].filter((m, i, a) => a.indexOf(m) === i);
  if (ids) {
    const filtered = chain.filter((m) => ids.has(m) || isGemini(m));
    if (filtered.length) chain = filtered;
  }
  const deadline = Date.now() + (opts.waitBudgetMs ?? 150_000);
  const sources = new Map<string, string>();
  let lastFatal = "";
  const maxTokens = opts.maxTokens ?? 8192;
  const effort = opts.effort ?? "medium";
  let fallbackNotified = false;
  let groqQuotaExhausted = false;

  while (!signal.aborted) {
    let transient = false;

    for (const model of chain) {
      if (signal.aborted) break;
      const until = cooldown.get(model) ?? 0;
      if (until > Date.now()) {
        transient = true;
        continue;
      }
      const msgs: GroqMessage[] = partial
        ? [
            ...messages,
            { role: "assistant", content: partial.length > PARTIAL_TAIL_CHARS ? partial.slice(-PARTIAL_TAIL_CHARS) : partial },
            { role: "user", content: "[Sistema] Tu respuesta anterior se interrumpió. Continúa exactamente desde el último carácter escrito, sin repetir nada, sin saludar y sin comentar la interrupción." },
          ]
        : messages;

      if (isGemini(model)) {
        // Gemini is used only after Groq explicitly reports exhausted quota.
        // Temporary rate limits, network errors, and invalid credentials do not trigger the alert.
        if (!groqQuotaExhausted) continue;
        if (!fallbackNotified && opts.notifyProviderFallback !== false) {
          emit({ type: "provider_fallback", provider: "Gemini", code: "203" });
          fallbackNotified = true;
        }
      }

      const geminiMessages: GroqMessage[] = isGemini(model) && search
        ? [
            ...msgs,
            {
              role: "system",
              content: "Groq agotó su cuota y estás respondiendo como respaldo. No tienes búsqueda web en esta solicitud. Fuentes ya encontradas por Groq: " + JSON.stringify([...sources].map(([url, title]) => ({ title, url }))) + ". No afirmes que acabas de buscar ni inventes fuentes. Si las fuentes recopiladas no bastan para verificar la pregunta, dilo claramente y separa la información general de los datos verificados.",
            },
          ]
        : msgs;
      emit({ type: "status", state: "generating", model });

      let res: Response | null = null;
      let errBody = "";
      for (const extras of [true, false]) {
        try {
          res = await fetch(`${isGemini(model) ? GEMINI : GROQ}/chat/completions`, {
            method: "POST",
            headers: { Authorization: `Bearer ${isGemini(model) ? geminiKey : apiKey}`, "Content-Type": "application/json" },
            body: JSON.stringify(bodyFor(model, geminiMessages, temperature, isGemini(model) ? false : search, extras, maxTokens, effort)),
            signal,
          });
        } catch (e) {
          if (signal.aborted) return { ok: false, text: partial, error: "aborted" };
          res = null;
          errBody = e instanceof Error ? e.message : "network";
          break;
        }
        if (res.ok) break;
        errBody = await res.text().catch(() => "");
        if (res.status === 400 && extras && /reasoning|include_reasoning/i.test(errBody)) continue;
        break;
      }

      if (!res) {
        cooldown.set(model, Date.now() + 4000);
        transient = true;
        emit({ type: "status", state: "switching", model });
        continue;
      }
      const lim = isGemini(model) ? 0 : Number(res.headers.get("x-ratelimit-limit-tokens"));
      if (lim) noteTpmLimit(lim);
      if (!res.ok) {
        const s = res.status;
        if (s === 401 || s === 403) {
          // Do not stop the whole chain on a provider-specific auth error: a configured
          // Gemini backup may still be usable when Groq credentials are temporarily invalid.
          cooldown.set(model, Date.now() + 3_600_000);
          lastFatal = isGemini(model) ? "Gemini rechazó la solicitud o su clave no tiene permisos." : "Groq rechazó la solicitud o su clave no tiene permisos.";
          continue;
        }
        if (s === 429 || s >= 500 || s === 498) {
          const quotaExhausted = s === 429 && /insufficient_quota|quota[_ -]?(?:exceeded|limit)|billing|tokens per (?:day|month)|requests per (?:day|month)|daily[_ -]?limit/i.test(errBody);
          if (quotaExhausted && !isGemini(model)) {
            groqQuotaExhausted = true;
            emit({ type: "quota_warning", provider: "Groq" });
          } else if (s === 429 && isGemini(model)) {
            emit({ type: "quota_warning", provider: "Gemini" });
          }
          cooldown.set(model, Date.now() + Math.min(parseRetryAfter(res, errBody), 120_000));
          transient = true;
        } else if (s === 413) {
          // Same per-request limit on every model: report it so the caller can shrink the context.
          const m = errBody.match(/Limit\s+(\d+).*?Requested\s+(\d+)/i);
          if (m) noteTpmLimit(Number(m[1]));
          return { ok: false, text: partial, error: "too_large", ...(m ? { limit: Number(m[1]), requested: Number(m[2]) } : {}) };
        } else if (s === 404 || /decommission|not.?found|does not exist|model_not/i.test(errBody)) {
          cooldown.set(model, Date.now() + 3_600_000);
        } else {
          lastFatal = errBody.slice(0, 400);
        }
        emit({ type: "status", state: "switching", model });
        continue;
      }

      // Stream the answer
      emit({ type: "model", model });
      const reader = res.body!.pipeThrough(new TextDecoderStream()).getReader();
      let buf = "";
      let finished = false;
      let usage = { in: 0, out: 0 };
      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buf += value;
          let idx: number;
          while ((idx = buf.indexOf("\n")) >= 0) {
            const line = buf.slice(0, idx).trim();
            buf = buf.slice(idx + 1);
            if (!line.startsWith("data:")) continue;
            const data = line.slice(5).trim();
            if (data === "[DONE]") {
              finished = true;
              continue;
            }
            let chunk: Record<string, any>;
            try {
              chunk = JSON.parse(data);
            } catch {
              continue;
            }
            if (chunk["error"]) throw new Error(String(chunk["error"]?.message ?? "stream error"));
            const choice = chunk["choices"]?.[0];
            const delta = choice?.delta ?? {};
            if (typeof delta.reasoning === "string" && delta.reasoning) emit({ type: "reasoning", text: delta.reasoning });
            if (typeof delta.content === "string" && delta.content) {
              partial += delta.content;
              emit({ type: "delta", text: delta.content });
            }
            if (Array.isArray(delta.executed_tools)) {
              for (const t of delta.executed_tools as Record<string, unknown>[]) {
                let args: unknown = t["arguments"];
                if (typeof args === "string") {
                  try {
                    args = JSON.parse(args);
                  } catch {
                    /* plain text */
                  }
                }
                const a = (args && typeof args === "object" ? args : {}) as Record<string, unknown>;
                const q = String(a["query"] ?? a["q"] ?? a["url"] ?? (typeof args === "string" ? args : "")).slice(0, 160);
                if (q) emit({ type: "step", id: `search-${String(t["index"] ?? q)}`, kind: "search", label: q, state: t["output"] ? "ok" : "run" });
              }
            }
            if (delta.executed_tools) {
              const before = sources.size;
              collectSources(delta.executed_tools, sources);
              if (sources.size !== before) emit({ type: "sources", sources: [...sources].map(([url, title]) => ({ url, title })) });
            }
            const u = chunk["x_groq"]?.usage ?? chunk["usage"];
            if (u) usage = { in: u.prompt_tokens ?? 0, out: u.completion_tokens ?? 0 };
            if (choice?.finish_reason) finished = true;
          }
        }
      } catch (e) {
        if (signal.aborted) return { ok: false, text: partial, error: "aborted" };
        // Interrupted mid-answer (quota or network): continue with the next model from here.
        cooldown.set(model, Date.now() + 15_000);
        transient = true;
        emit({ type: "status", state: "switching", model, detail: e instanceof Error ? e.message : undefined });
        continue;
      }
      if (finished) {
        emit({ type: "done", model, usage });
        return { ok: true, model, usage, text: partial };
      }
      cooldown.set(model, Date.now() + 10_000);
      transient = true;
    }

    if (signal.aborted) break;
    if (!transient) {
      return { ok: false, text: partial, error: `provider:${lastFatal ? `El proveedor rechazó la solicitud: ${lastFatal}` : "Ningún modelo disponible pudo responder."}` };
    }
    const soonest = Math.min(...chain.map((m) => cooldown.get(m) ?? 0));
    const wait = Math.max(1500, Math.min(soonest - Date.now(), 20_000));
    if (Date.now() + wait > deadline) {
      emit({ type: "paused", retryIn: Math.ceil(wait / 1000), partialLength: partial.length });
      return { ok: false, text: partial, error: "paused" };
    }
    emit({ type: "status", state: "waiting", retryIn: Math.ceil(wait / 1000) });
    await sleep(wait, signal);
  }
  return { ok: false, text: partial, error: "aborted" };
}
