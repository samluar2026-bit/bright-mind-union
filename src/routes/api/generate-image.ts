import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

const Body = z.object({ prompt: z.string().min(3).max(4000), stream: z.boolean().default(true) });

export const Route = createFileRoute("/api/generate-image")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { authenticate, loadPlanContext, recordUsage, jsonError } = await import("@/lib/server/auth.server");
        const auth = await authenticate(request);
        if (!auth) return jsonError(401, "unauthorized", "Inicia sesión para generar imágenes.");
        let body: z.infer<typeof Body>;
        try {
          body = Body.parse(await request.json());
        } catch {
          return jsonError(400, "invalid", "Describe la imagen (mínimo 3 caracteres).");
        }
        const { usage, plan } = await loadPlanContext(auth.client);
        if (!plan) return jsonError(500, "no_plan", "No se pudo cargar tu plan.");
        if (usage.images_month >= plan.monthly_images) {
          return jsonError(402, "limit_reached", plan.monthly_images === 0 ? "Tu plan no incluye generación de imágenes." : `Has usado las ${plan.monthly_images} imágenes mensuales de tu plan.`);
        }
        const apiKey = process.env["LOVABLE_API_KEY"];
        if (!apiKey) return jsonError(503, "not_configured", "La generación de imágenes necesita configuración.");
        const { generateImage, imageSettings } = await import("@/lib/server/image-gateway.server");
        try {
          const upstream = await generateImage(apiKey, body.prompt, body.stream, request.signal);
          await recordUsage({ user_id: auth.userId, kind: "image", provider: "lovable-ai", model: imageSettings.model, status: upstream.ok ? "ok" : "error", error: upstream.ok ? null : `HTTP ${upstream.status}` });
          return new Response(upstream.body, {
            status: upstream.status,
            headers: { "Content-Type": upstream.headers.get("Content-Type") ?? "application/json", "Cache-Control": "no-cache" },
          });
        } catch (e) {
          if (request.signal.aborted || (e instanceof Error && e.name === "AbortError")) return new Response(null, { status: 499 });
          throw e;
        }
      },
    },
  },
});
