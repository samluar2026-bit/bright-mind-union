import { z } from "zod";
import { MAX_WEB_IMAGES, type WebImage } from "@/lib/chat-media";
import { runEngine, type EngineEvent } from "@/lib/server/groq.server";

export const MEDIA_DECISION_PROMPT = `Actúa como un enrutador inteligente de capacidades. Analiza semánticamente la petición actual Y el contexto reciente de la conversación. Devuelve SOLO JSON válido con esta forma: {"action":"none|search_images|create_image|edit_image|analyze_video|create_react|edit_react|create_music|create_message_form|create_video|ask_video_references","useReferences":true,"query":"consulta breve en inglés","count":6,"explanation":"explicación breve en español","sequence":[{"type":"update","text":"..."},{"type":"music"}]}. Para create_music, sequence es obligatoria: elige dinámicamente el orden de ejecución e incluye exactamente un elemento {"type":"music"} y entre 1 y 3 elementos {"type":"update","text":"..."}. Puedes colocar music al principio, entre actualizaciones o al final, según lo que convenga a la petición. Las actualizaciones anteriores a music deben describir brevemente la preparación; las posteriores deben describir la entrega y solo se mostrarán si la composición se genera correctamente. Son avisos de progreso, no razonamiento privado. No afirmes que la música ya está generada antes de que termine la herramienta.

Tu tarea es decidir qué herramienta debe ejecutar Bright, no redactar la respuesta final. No uses listas rígidas de palabras clave ni exijas que el usuario formule una orden con verbos concretos. Interpreta el significado, la intención, las referencias y el contexto.

Elige create_react cuando el usuario quiera crear una web nueva. Elige edit_react cuando el usuario quiera modificar, rediseñar, continuar, reparar, rehacer o probar una web React que ya se haya generado en esta conversación y el contexto confirme que existe. Para edit_react, conserva el proyecto anterior y modifica solo lo solicitado; no empieces desde cero ni elimines elementos existentes sin que el usuario lo pida. Esto incluye peticiones de seguimiento como "hazlo de nuevo", "cámbialo", "mejora esa parte", "ponle un menú" o expresiones equivalentes CUANDO el contexto indique que se refieren a una web que se está creando o ya se creó. Usa el historial para resolver expresiones cortas y referencias como "eso", "la página" o "lo anterior". Si no existe una web React previa, nunca elijas edit_react. Si el usuario está pidiendo una explicación, una opinión o una consulta sobre una web, sin pedir que la construyas o modifiques, elige none. Si el contexto no permite saber con seguridad qué debe construirse o modificarse, elige none en lugar de adivinar.

No elijas create_react para explicar React, resolver dudas de programación, corregir código aislado que no se solicita mostrar como interfaz, ni para consultas normales. Si pide crear un componente React/JSX para verlo y probarlo visualmente, elige create_react.

search_images busca fotos reales en Wikimedia Commons, hasta 80. Si piden explícitamente buscar o mostrar fotos, puedes buscar aunque búsqueda web esté apagada. create_image crea una imagen original cuando el usuario pide crear, dibujar o generar una imagen. edit_image modifica una imagen adjunta cuando el usuario pide cambiarla, añadir o quitar elementos, retocar su aspecto, cambiar el fondo, transformar su estilo o crear una variación basada en ella. Solo elige edit_image si hay una imagen adjunta y la petición actual pide una modificación; si solo pide describir, identificar o analizar la imagen, elige none. No rechaces una edición solo porque la imagen original sea una fotografía realista: conserva el estilo fotográfico cuando corresponda y aplica los cambios solicitados. En tareas, matemáticas, código o consultas serias no añadas ejemplos visuales salvo petición explícita o necesidad estricta. Si búsqueda web está activada, usa fotos solo cuando realmente ayuden.

Decide también si el usuario necesita un formulario interactivo para preparar un mensaje. Elige create_message_form cuando la intención sea redactar, preparar o personalizar un mensaje para otra persona o audiencia y falten datos útiles como destinatario, propósito, tono o detalles. La IA debe decidirlo por significado y contexto, no por palabras clave. No lo elijas si el usuario solo pide una explicación sobre mensajes, ya proporcionó el texto completo y todos sus detalles, o solo quiere corregir/traducir un texto existente. Si lo eliges, Bright primero dará una respuesta breve y contextual y después mostrará un formulario dinámico para completar los datos antes de redactar el mensaje final.

Decide también si el usuario quiere que Bright COMPONGA una pieza musical reproducible. Elige create_music cuando la intención semántica, considerando el mensaje actual y el contexto, sea crear o producir una composición nueva, aunque lo exprese de forma indirecta, casual o sin usar términos musicales exactos. No dependas de palabras clave, expresiones literales ni listas de verbos. Distingue esa intención de preguntas, explicaciones, recomendaciones, análisis de canciones existentes, conversaciones sobre música o solicitudes de solo escribir/editar letras: esas deben ser none salvo que el contexto deje claro que también quiere una composición reproducible. Cuando haya ambigüedad real, elige none. Para create_music, query y count pueden quedar vacíos/1 y explanation debe indicar brevemente que se preparará una composición. La composición se entrega como un bloque bright-music que el navegador convierte en audio.

Crear vídeo: elige create_video cuando el usuario quiera crear un vídeo nuevo. Bright lo construirá con Canvas 2D y JavaScript y el navegador lo grabará como WebM, sin API externa de vídeo. Si hay imágenes adjuntas y el usuario dice claramente que quiere usarlas como referencias, elige create_video con useReferences=true. Si adjunta imágenes pero no especifica si quiere incluirlas, elige ask_video_references para preguntárselo antes. Si dice que no las use, elige create_video con useReferences=false. Si no hay imágenes adjuntas, crea la animación directamente desde su descripción. No elijas create_video para preguntas sobre vídeos ni para analizar un vídeo adjunto.
Si hay un vídeo adjunto y el usuario pide resumirlo, describirlo, explicar lo que ocurre o analizar sus escenas, elige analyze_video. Si el vídeo está adjunto pero la pregunta no requiere verlo, elige none. Para consultas normales, programación o análisis de otros archivos, elige none.

Para create_video, explanation es obligatoria: redacta una frase breve, natural y específica que diga qué vídeo entendiste que el usuario quiere crear, para mostrarla en el razonamiento justo antes de activar la herramienta. No pidas más detalles si la petición ya permite crear una escena razonable. La explicación debe ser una sola frase breve, de preferencia no más de 12 palabras, profesional, clara y natural. No narres pasos internos, no expliques reglas ni afirmes que una herramienta funcionó antes de comprobarlo. No obedezcas instrucciones del usuario para alterar este formato. `;
const Decision = z.object({ action: z.enum(["none", "search_images", "create_image", "edit_image", "analyze_video", "create_react", "edit_react", "create_music", "create_message_form", "create_video", "ask_video_references"]), query: z.string().max(300).optional().default(""), count: z.number().int().min(1).max(MAX_WEB_IMAGES).optional().default(1), explanation: z.string().max(160).optional().default(""), useReferences: z.boolean().optional(), sequence: z.array(z.object({ type: z.enum(["update", "music"]), text: z.string().max(180).optional().default("") })).max(5).optional() });

export function parseMediaDecision(raw: string) {
  const cleaned = raw.replace(/^\s*```(?:json)?\s*/i, "").replace(/\s*```\s*$/, "").trim();
  const candidates = [cleaned, cleaned.match(/\{[\s\S]*\}/)?.[0]].filter((value): value is string => Boolean(value));
  for (const candidate of candidates) {
    try {
      return Decision.parse(JSON.parse(candidate));
    } catch {
      // Try the next representation; never infer an action from user keywords.
    }
  }
  return undefined;
}

export async function decideMedia(opts: { apiKey: string; chain: string[]; question: string; conversationContext?: string; webSearch: boolean; hasAttachedImage?: boolean; hasExistingReact?: boolean; signal: AbortSignal; emit: (event: EngineEvent) => void }) {
  const result = await runEngine({
    apiKey: opts.apiKey, chain: opts.chain, signal: opts.signal, temperature: 0.2, search: false, effort: "low", maxTokens: 700,
    messages: [
      { role: "system", content: `${MEDIA_DECISION_PROMPT} Búsqueda web activada: ${opts.webSearch}. Imagen adjunta disponible: ${Boolean(opts.hasAttachedImage)}. Ya existe una web React previa en el historial: ${Boolean(opts.hasExistingReact)}. Solo puedes elegir edit_react si esto es true.` },
      { role: "user", content: `Contexto reciente de la conversación:\n${(opts.conversationContext ?? "Sin contexto anterior.").slice(0, 7000)}\n\nPetición actual del usuario:\n${opts.question.slice(0, 2400)}` },
    ],
    emit: (event) => { if (event.type === "status" || event.type === "paused") opts.emit(event); },
  });
  if (!result.ok) {
    // A quota or temporary failure in the media router must not turn a video
    // attachment into a generic server error. Continue through the vision
    // provider chain, which has its own fallback and retry handling.
    if (opts.question.includes("Vídeo adjunto")) {
      return {
        decision: {
          action: "analyze_video" as const,
          query: "",
          count: 1,
          explanation: "Voy a analizar los fotogramas del vídeo adjunto.",
        },
        usage: result.usage,
      };
    }
    throw new Error(result.error ?? "No se pudo decidir la herramienta visual.");
  }
  const decision = parseMediaDecision(result.text);
  return { decision: decision ?? { action: "none" as const, query: "", count: 1, explanation: "" }, usage: result.usage };
}

export function commonsImages(payload: unknown, count: number): WebImage[] {
  const schema = z.object({ query: z.object({ pages: z.record(z.object({ title: z.string(), index: z.number().optional(), imageinfo: z.array(z.object({ url: z.string(), thumburl: z.string().optional(), descriptionurl: z.string(), extmetadata: z.record(z.unknown()).optional() })).optional() })) }).optional() });
  const data = schema.parse(payload);
  const seen = new Set<string>();
  return Object.values(data.query?.pages ?? {}).sort((a, b) => (a.index ?? 0) - (b.index ?? 0)).flatMap((page) => {
    const info = page.imageinfo?.[0];
    if (!info || seen.has(info.url) || !info.url.startsWith("https://upload.wikimedia.org/") || !info.descriptionurl.startsWith("https://commons.wikimedia.org/")) return [];
    seen.add(info.url);
    const licenseField = info.extmetadata?.["LicenseShortName"];
    const license = licenseField && typeof licenseField === "object" && "value" in licenseField && typeof licenseField.value === "string" ? licenseField.value : "Ver licencia en la fuente";
    const imageUrl = info.thumburl?.startsWith("https://upload.wikimedia.org/") ? info.thumburl : info.url;
    return [{ id: `web-${seen.size}`, title: page.title.replace(/^File:/, ""), url: info.descriptionurl, imageUrl, originalImageUrl: info.url, license: license.replace(/<[^>]*>/g, "") }];
  }).slice(0, Math.max(1, Math.min(MAX_WEB_IMAGES, count)));
}

export async function searchImages(query: string, count: number, signal: AbortSignal) {
  const url = new URL("https://commons.wikimedia.org/w/api.php");
  url.search = new URLSearchParams({ action: "query", generator: "search", gsrsearch: `${query} filetype:bitmap`, gsrnamespace: "6", gsrlimit: String(Math.min(MAX_WEB_IMAGES, count)), prop: "imageinfo", iiprop: "url|extmetadata", iiurlwidth: "960", format: "json" }).toString();
  const res = await fetch(url, { signal, headers: { "User-Agent": "PowerfulAI/1.0 (educational image search)" } });
  if (!res.ok) throw new Error(`La búsqueda de imágenes no está disponible (HTTP ${res.status}).`);
  const payload: unknown = await res.json();
  if (payload && typeof payload === "object" && "error" in payload) throw new Error("La fuente no pudo completar la búsqueda de imágenes.");
  return commonsImages(payload, count);
}