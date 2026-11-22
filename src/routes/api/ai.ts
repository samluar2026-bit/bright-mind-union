import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

const Msg = z.object({
  role: z.enum(["user", "assistant"]),
  content: z.string().max(200_000),
  images: z.array(z.string().max(7_000_000)).max(3).optional(),
});

const Body = z.object({
  mode: z.enum(["chat", "tool"]),
  messages: z.array(Msg).max(80).default([]),
  model: z.string().max(120).optional(),
  temperature: z.number().min(0).max(2).default(0.7),
  language: z.string().max(40).optional(),
  webSearch: z.boolean().default(false),
  resumePartial: z.string().max(200_000).optional(),
  tool: z
    .object({
      slug: z.string().max(80),
      values: z.record(z.string().max(60_000)).default({}),
      documentText: z.string().max(150_000).optional(),
      images: z.array(z.string().max(7_000_000)).max(3).optional(),
    })
    .optional(),
});

export const Route = createFileRoute("/api/ai")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { authenticate, loadPlanContext, recordUsage, jsonError } = await import("@/lib/server/auth.server");
        const auth = await authenticate(request);
        if (!auth) return jsonError(401, "unauthorized", "Inicia sesión para usar la IA.");

        let body: z.infer<typeof Body>;
        try {
          body = Body.parse(await request.json());
        } catch {
          return jsonError(400, "invalid", "Solicitud no válida.");
        }

        const apiKey = process.env["GROQ_API_KEY"];
        if (!apiKey) return jsonError(503, "not_configured", "El servicio de IA todavía necesita configuración (falta la clave de Groq).");

        const { client, userId } = auth;
        const { usage, plan, settings } = await loadPlanContext(client);
        if (!plan) return jsonError(500, "no_plan", "No se pudo cargar tu plan.");

        const perMinute = Number(settings["rate_limit_per_minute"] ?? 20);
        if (usage.last_minute >= perMinute) {
          return jsonError(429, "rate_limited", `Has enviado demasiadas solicitudes en un minuto (máximo ${perMinute}). Espera unos segundos.`);
        }

        const { data: provider } = await client.from("api_providers").select("*").eq("slug", "groq").maybeSingle();
        if (provider && !provider.is_enabled) return jsonError(503, "provider_disabled", "El proveedor de IA está desactivado por el administrador.");

        const { toolBySlug } = await import("@/lib/tools");
        const tool = body.mode === "tool" && body.tool ? toolBySlug(body.tool.slug) : undefined;
        if (body.mode === "tool") {
          if (!tool || !["ai", "search", "url", "vision", "document"].includes(tool.kind)) return jsonError(404, "tool_not_found", "Herramienta no encontrada.");
          const { data: override } = await client.from("tools").select("*").eq("slug", tool.slug).maybeSingle();
          if (override && !override.is_active) return jsonError(403, "tool_disabled", "Esta herramienta está desactivada temporalmente.");
          const minRank = override?.min_plan_rank ?? tool.minRank;
          if (plan.rank < minRank) return jsonError(402, "plan_required", "Esta herramienta requiere un plan superior.", { minRank });
          if (!body.resumePartial && usage.tools_today >= plan.daily_tool_runs) {
            return jsonError(402, "limit_reached", `Has alcanzado el límite diario de herramientas de tu plan ${plan.name} (${plan.daily_tool_runs}).`);
          }
        } else if (!body.resumePartial && usage.messages_month >= plan.monthly_messages) {
          return jsonError(402, "limit_reached", `Has usado los ${plan.monthly_messages} mensajes mensuales de tu plan ${plan.name}.`);
        }

        // Images
        const maxBytes = Math.min(plan.max_file_mb, 4) * 1024 * 1024;
        const lastUser = [...body.messages].reverse().find((m) => m.role === "user");
        const images = body.mode === "tool" ? (body.tool?.images ?? []) : (lastUser?.images ?? []);
        for (const img of images) {
          if (!/^data:image\/(png|jpe?g|webp|gif);base64,/.test(img)) return jsonError(400, "bad_image", "Formato de imagen no admitido.");
          if (img.length * 0.75 > maxBytes) return jsonError(413, "image_too_large", `La imagen supera el máximo permitido (${Math.min(plan.max_file_mb, 4)} MB).`);
        }
        if (tool?.kind === "vision" && images.length === 0) return jsonError(400, "image_required", "Sube una imagen para esta herramienta.");

        // Model chain
        const defaultModel = provider?.default_model ?? "openai/gpt-oss-20b";
        const fallbacks = provider?.fallback_models?.length ? provider.fallback_models : ["openai/gpt-oss-120b", "llama-3.3-70b-versatile", "qwen/qwen3.8-27b", "llama-3.1-8b-instant"];
        const vision = provider?.vision_models?.length ? provider.vision_models : ["qwen/qwen3.8-27b"];
        const requested = body.model && body.model !== "auto" ? body.model : undefined;
        if (requested && plan.allowed_models.length && !plan.allowed_models.includes(requested)) {
          return jsonError(402, "model_locked", "Ese modelo no está incluido en tu plan.");
        }
        const search = body.mode === "tool" ? tool?.kind === "search" : body.webSearch;
        let chain: string[];
        if (images.length) chain = [...vision];
        else if (search) {
          const oss = ["openai/gpt-oss-20b", "openai/gpt-oss-120b"];
          chain = requested?.startsWith("openai/gpt-oss") ? [requested, ...oss] : oss;
        } else chain = [requested ?? defaultModel, defaultModel, ...fallbacks];

        const now = new Date();
        const lang = body.language && body.language !== "auto" ? `Responde siempre en ${body.language}.` : "Responde en el idioma del usuario.";
        const baseSystem = [
          `Eres Bright 1.0, el asistente de inteligencia artificial de POWERFUL AI: honesto y útil. Si te preguntan tu nombre o modelo, eres Bright 1.0.`,
          ...(tool
            ? []
            : [
                `Habla en tono cercano, informal y amigable, con expresiones peruanas casuales y naturales (por ejemplo: "Hola pe, ¿qué tal? Vamos a empezar tranquilo, mira…", "de una", "chévere"). No exageres la jerga y mantén la información precisa y seria.`,
              ]),
          `Fecha y hora actual (UTC): ${now.toISOString()}. Estamos en el año ${now.getUTCFullYear()}.`,
          `Nunca inventes datos, cifras, fuentes, enlaces ni resultados de búsqueda. Si no sabes algo o no tienes datos actualizados, dilo con claridad.`,
          search
            ? `En esta solicitud tienes búsqueda web real: úsala para información actual y cita las fuentes con enlaces Markdown.`
            : `En esta solicitud no navegas por internet, salvo el contenido web real que se te entregue abajo. Si se necesitan datos actuales, sugiere activar la búsqueda web.`,
          `Usa Markdown claro. El código va en bloques con el lenguaje indicado.`,
          lang,
        ].join("\n");

        type GM = import("@/lib/server/groq.server").GroqMessage;
        const messages: GM[] = [];
        let systemText = tool?.system ? `${tool.system}\n\n${baseSystem}` : baseSystem;

        const stream = new ReadableStream<Uint8Array>({
          async start(controller) {
            const enc = new TextEncoder();
            const emit = (e: unknown) => {
              try {
                controller.enqueue(enc.encode(JSON.stringify(e) + "\n"));
              } catch {
                /* closed */
              }
            };
            try {
              const { readWebPage, extractUrls } = await import("@/lib/server/web.server");
              const { runEngine } = await import("@/lib/server/groq.server");

              // Real web reading for URLs in the request
              const urls =
                body.mode === "tool"
                  ? tool?.kind === "url" && body.tool?.values["url"]
                    ? [body.tool.values["url"]]
                    : []
                  : extractUrls(lastUser?.content ?? "");
              const sources: { title: string; url: string }[] = [];
              if (urls.length && !body.resumePartial) {
                for (const u of urls) {
                  emit({ type: "status", state: "reading", detail: u });
                  const page = await readWebPage(u);
                  if (page.ok) {
                    sources.push({ title: page.title || page.url, url: page.url });
                    systemText += `\n\n--- CONTENIDO REAL DE ${page.url} (leído el ${now.toISOString().slice(0, 10)}) ---\nTítulo: ${page.title}\nDescripción: ${page.description}\n${page.text}\n--- FIN ---`;
                  } else {
                    systemText += `\n\nNo se pudo leer ${u}: ${page.error}. Indícalo al usuario; no inventes su contenido.`;
                  }
                }
                if (sources.length) emit({ type: "sources", sources });
              } else if (urls.length && body.resumePartial) {
                for (const u of urls) {
                  const page = await readWebPage(u);
                  if (page.ok) systemText += `\n\n--- CONTENIDO REAL DE ${page.url} ---\n${page.text}\n--- FIN ---`;
                }
              }

              messages.push({ role: "system", content: systemText });
              if (body.mode === "tool" && tool) {
                const prompt = tool.prompt ? tool.prompt(body.tool?.values ?? {}) : "";
                const doc = body.tool?.documentText ? `\n\n--- DOCUMENTO DEL USUARIO ---\n${body.tool.documentText}\n--- FIN DEL DOCUMENTO ---` : "";
                const text = (prompt + doc).trim() || "Analiza el contenido.";
                messages.push({
                  role: "user",
                  content: images.length ? [{ type: "text", text }, ...images.map((url) => ({ type: "image_url" as const, image_url: { url } }))] : text,
                });
              } else {
                const hist = body.messages.slice(-40);
                hist.forEach((m, i) => {
                  const isLast = i === hist.length - 1;
                  if (isLast && m.role === "user" && m.images?.length) {
                    messages.push({ role: "user", content: [{ type: "text", text: m.content || "Analiza la imagen." }, ...m.images.map((url) => ({ type: "image_url" as const, image_url: { url } }))] });
                  } else {
                    messages.push({ role: m.role, content: m.content || "(vacío)" });
                  }
                });
              }

              const result = await runEngine({
                apiKey,
                chain,
                messages,
                temperature: body.temperature,
                search: Boolean(search),
                partial: body.resumePartial,
                signal: request.signal,
                emit,
              });

              const kind = body.mode === "tool" ? "tool" : search ? "search" : images.length ? "chat" : "chat";
              if (result.ok) {
                await recordUsage({ user_id: userId, kind, provider: "groq", model: result.model, tool_slug: tool?.slug ?? null, tokens_in: result.usage?.in ?? 0, tokens_out: result.usage?.out ?? 0 });
              } else if (result.error && result.error !== "paused" && result.error !== "aborted") {
                const [code, ...rest] = result.error.split(":");
                emit({ type: "error", code, message: rest.join(":") || "No se pudo completar la respuesta." });
                await recordUsage({ user_id: userId, kind, provider: "groq", model: chain[0], tool_slug: tool?.slug ?? null, status: "error", error: result.error.slice(0, 500) });
              }
            } catch (e) {
              console.error("ai route error", e);
              emit({ type: "error", code: "server", message: "Error interno del servidor. Inténtalo de nuevo." });
              await recordUsage({ user_id: userId, kind: body.mode, provider: "groq", status: "error", error: e instanceof Error ? e.message.slice(0, 500) : "server" });
            } finally {
              try {
                controller.close();
              } catch {
                /* already closed */
              }
            }
          },
        });

        return new Response(stream, {
          headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-cache, no-transform" },
        });
      },
    },
  },
});
