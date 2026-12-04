/**
 * Fits any conversation or file into the provider's per-request token limit.
 * - Small content is sent as is.
 * - Old history is trimmed (newest first).
 * - Big files/messages are read completely in parts ("map"), each part is turned into faithful notes,
 *   and the notes are combined ("reduce") until they fit. Nothing is cut off silently.
 */
import { getTpmLimit, runEngine, type EngineEvent } from "./groq.server";

export type Doc = { name: string; text: string };
export type HistMsg = { role: "user" | "assistant"; content: string; docs?: Doc[] | undefined };

let charsPerToken = 3.2;
export const estimateTokens = (s: string) => Math.ceil(s.length / charsPerToken);
export const tokensToChars = (t: number) => Math.floor(t * charsPerToken);

/** Usable input tokens per request (keeps room for the provider's own accounting). */
export const inputBudget = (mode: "default" | "react" = "default") => Math.max(1500, Math.min(Math.floor(getTpmLimit() * (mode === "react" ? 0.9 : 0.7)), 100_000));

/** Called after a "request too large" answer: calibrate the token estimate. */
export function calibrate(estimated: number, requested: number) {
  if (estimated > 0 && requested > estimated) charsPerToken = Math.max(1.5, (charsPerToken * estimated) / requested / 1.05);
}

/** Keeps the start and the end of a long text. */
export function clip(text: string, maxTokens: number) {
  const max = tokensToChars(maxTokens);
  if (text.length <= max) return text;
  const half = Math.floor((max - 40) / 2);
  return `${text.slice(0, half)}\n…[parte intermedia omitida por espacio]…\n${text.slice(-half)}`;
}

/** Splits text in pieces of at most `maxTokens`, preferring paragraph/line boundaries. Every character is kept. */
export function splitChunks(text: string, maxTokens: number): string[] {
  const max = Math.max(200, tokensToChars(maxTokens));
  const out: string[] = [];
  let rest = text;
  while (rest.length > max) {
    let cut = rest.lastIndexOf("\n\n", max);
    if (cut < max * 0.5) cut = rest.lastIndexOf("\n", max);
    if (cut < max * 0.5) cut = rest.lastIndexOf(" ", max);
    if (cut < max * 0.5) cut = max;
    out.push(rest.slice(0, cut));
    rest = rest.slice(cut);
  }
  if (rest.length) out.push(rest);
  return out;
}

export const docBlock = (d: Doc) => `--- ARCHIVO ADJUNTO: ${d.name} ---\n${d.text}\n--- FIN DE ${d.name} ---`;

/** Newest messages that fit in `budget` tokens; long old messages are clipped. */
export function fitHistory(history: HistMsg[], budget: number): { kept: { role: "user" | "assistant"; content: string }[]; omitted: number } {
  const kept: { role: "user" | "assistant"; content: string }[] = [];
  let used = 0;
  for (let i = history.length - 1; i >= 0; i--) {
    const m = history[i]!;
    const docs = (m.docs ?? []).map((d) => `[Archivo "${d.name}" compartido antes. Extracto:]\n${clip(d.text, 250)}`);
    const content = clip([m.content || "(vacío)", ...docs].join("\n\n"), m.role === "assistant" ? 700 : 500);
    const t = estimateTokens(content) + 8;
    if (used + t > budget) return { kept: kept.reverse(), omitted: i + 1 };
    kept.push({ role: m.role, content });
    used += t;
  }
  return { kept: kept.reverse(), omitted: 0 };
}

const MAP_CHAIN = ["openai/gpt-oss-20b", "openai/gpt-oss-120b", "qwen/qwen3.8-27b"];
const digestCache = new Map<string, { at: number; notes: string; parts: number }>();

async function hash(s: string) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/**
 * Reads every part of the documents and returns notes that fit in `targetTokens`.
 * Progress is reported through `emit` so the client keeps showing a live status.
 */
export async function digestDocs(opts: {
  apiKey: string;
  question: string;
  docs: Doc[];
  targetTokens: number;
  signal: AbortSignal;
  emit: (e: EngineEvent) => void;
}): Promise<{ notes: string; parts: number; usage: { in: number; out: number } }> {
  const { apiKey, signal, emit } = opts;
  const usage = { in: 0, out: 0 };
  const key = await hash(JSON.stringify([opts.question.slice(0, 2000), opts.docs, opts.targetTokens]));
  const cached = digestCache.get(key);
  if (cached && Date.now() - cached.at < 30 * 60_000) return { notes: cached.notes, parts: cached.parts, usage };

  let docs = opts.docs;
  let totalParts = 0;
  for (let round = 0; round < 6 && !signal.aborted; round++) {
    const chunkTokens = Math.max(800, inputBudget() - 900);
    type Piece = { name: string; part: number; of: number; text: string };
    const pieces: Piece[] = docs.flatMap((d) => splitChunks(d.text, chunkTokens).map((text, i, a) => ({ name: d.name, part: i + 1, of: a.length, text })));
    if (round === 0) totalParts = pieces.length;
    const notes: string[] = new Array(pieces.length).fill("");
    let done = 0;
    let next = 0;
    const progress = () => emit({ type: "status", state: "digesting", detail: round === 0 ? `${done}/${pieces.length}` : `combinando ${done}/${pieces.length}` });
    progress();

    const worker = async (w: number) => {
      const chain = [...MAP_CHAIN.slice(w % MAP_CHAIN.length), ...MAP_CHAIN.slice(0, w % MAP_CHAIN.length)];
      while (next < pieces.length && !signal.aborted) {
        const idx = next++;
        const p = pieces[idx]!;
        const messages = [
          {
            role: "system" as const,
            content:
              "Eres un lector meticuloso. Lees un fragmento de un archivo largo y escribes notas fieles para que otro asistente pueda responder sin ver el original. No inventes nada. Si el fragmento contiene la respuesta directa, cópiala literalmente primero. Conserva datos, cifras, nombres, fechas, definiciones, citas cortas y código importante tal cual. Si la tarea es resumir o explicar, resume las ideas clave del fragmento. Escribe SOLO lo que sí aparece: nunca digas qué falta, qué no se menciona ni escribas conclusiones. Si el fragmento no aporta nada a la tarea, responde exactamente: SIN DATOS RELEVANTES",
          },
          {
            role: "user" as const,
            content: `Tarea del usuario: ${clip(opts.question, 350)}\n\nFragmento ${p.part} de ${p.of} de "${p.name}":\n${p.text}\n\nEscribe las notas (máximo ~250 palabras, solo lo que sí aparece).`,
          },
        ];
        let text = "";
        while (!signal.aborted) {
          const r = await runEngine({
            apiKey,
            chain,
            messages,
            temperature: 0.2,
            search: false,
            signal,
            maxTokens: 1400,
            effort: "low",
            waitBudgetMs: 600_000,
            emit: (e) => {
              if (e.type === "status" && e.state === "waiting") progress();
            },
          });
          if (r.ok) {
            text = r.text.trim();
            usage.in += r.usage?.in ?? 0;
            usage.out += r.usage?.out ?? 0;
            break;
          }
          if (r.error === "paused") continue;
          if (r.error === "too_large") {
            if (r.requested) calibrate(estimateTokens(messages.map((m) => m.content).join("\n")), r.requested);
            // Re-split this piece smaller and read both halves.
            const halves = splitChunks(p.text, Math.max(400, Math.floor(estimateTokens(p.text) / 2)));
            messages[1]!.content = `Tarea del usuario: ${clip(opts.question, 250)}\n\nFragmento ${p.part} de ${p.of} de "${p.name}":\n${halves[0]}\n\nEscribe las notas (máximo ~250 palabras, solo lo que sí aparece).`;
            if (halves[1]) pieces.push({ ...p, text: halves.slice(1).join("") });
            notes.push("");
            continue;
          }
          text = `(No se pudo leer esta parte: ${r.error ?? "error"})`;
          break;
        }
        notes[idx] = /^\W*SIN DATOS RELEVANTES\W*$/i.test(text) ? "" : `[${p.name} · parte ${p.part}/${p.of}]\n${text}`;
        done++;
        progress();
      }
    };
    await Promise.all([0, 1, 2].map(worker));
    const joined = notes.filter(Boolean).join("\n\n") || "(El archivo no contiene información relevante para la tarea.)";
    if (estimateTokens(joined) <= opts.targetTokens || round === 5) {
      const final = clip(joined, opts.targetTokens);
      digestCache.set(key, { at: Date.now(), notes: final, parts: totalParts });
      if (digestCache.size > 50) digestCache.delete(digestCache.keys().next().value!);
      return { notes: final, parts: totalParts, usage };
    }
    docs = [{ name: "Notas de lectura", text: joined }];
  }
  return { notes: "", parts: totalParts, usage };
}
