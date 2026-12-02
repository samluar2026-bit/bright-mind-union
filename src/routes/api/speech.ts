import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

const Body = z.object({ text: z.string().trim().min(1).max(5000) });

export const Route = createFileRoute("/api/speech")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { authenticate, jsonError } = await import("@/lib/server/auth.server");
        const auth = await authenticate(request);
        if (!auth) return jsonError(401, "unauthorized", "Inicia sesión para escuchar las respuestas.");

        const apiKey = process.env["CARTESIA_API_KEY"];
        const voiceId = process.env["CARTESIA_VOICE_ID"];
        if (!apiKey || !voiceId) {
          return jsonError(503, "not_configured", "La lectura de voz todavía no está configurada en el servidor.");
        }

        let body: z.infer<typeof Body>;
        try {
          body = Body.parse(await request.json());
        } catch {
          return jsonError(400, "invalid", "El texto para leer no es válido.");
        }

        try {
          const upstream = await fetch("https://api.cartesia.ai/tts/bytes", {
            method: "POST",
            headers: {
              Authorization: `Bearer ${apiKey}`,
              "Cartesia-Version": "2026-03-01",
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              model_id: "sonic-3",
              transcript: body.text,
              voice: { mode: "id", id: voiceId },
              language: "es",
              output_format: {
                container: "mp3",
                encoding: "mp3",
                sample_rate: 44100,
                bit_rate: 128000,
              },
            }),
            signal: request.signal,
          });

          if (!upstream.ok) {
            const details = await upstream.text().catch(() => "");
            console.error("Cartesia TTS failed:", upstream.status, details.slice(0, 500));
            if (upstream.status === 401 || upstream.status === 403) {
              return jsonError(502, "provider_auth", "Cartesia rechazó la configuración de voz del servidor.");
            }
            if (upstream.status === 429) {
              return jsonError(429, "provider_limit", "Se alcanzó el límite de uso de Cartesia. Inténtalo más tarde.");
            }
            return jsonError(502, "provider", "Cartesia no pudo generar el audio. Inténtalo de nuevo.");
          }

          return new Response(upstream.body, {
            headers: {
              "Content-Type": "audio/mpeg",
              "Cache-Control": "no-store",
              "X-Content-Type-Options": "nosniff",
            },
          });
        } catch (error) {
          if (request.signal.aborted || (error instanceof Error && error.name === "AbortError")) {
            return new Response(null, { status: 499 });
          }
          console.error("Cartesia TTS route error:", error);
          return jsonError(502, "provider", "No se pudo conectar con Cartesia.");
        }
      },
    },
  },
});
