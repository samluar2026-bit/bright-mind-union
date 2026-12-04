import { createFileRoute } from "@tanstack/react-router";

const MODEL = "openai/gpt-4o-mini-tts";
const MAX_TEXT_LENGTH = 4_000;

// Temporary call-only TTS route. The browser never receives the Lovable project key.
export const Route = createFileRoute("/api/speech")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { authenticate, jsonError, recordUsage } = await import("@/lib/server/auth.server");
        const auth = await authenticate(request);
        if (!auth) return jsonError(401, "unauthorized", "No autorizado.");

        const apiKey = process.env["LOVABLE_API_KEY"];
        if (!apiKey) return jsonError(503, "not_configured", "Speech service unavailable.");

        let body: { text?: unknown };
        try {
          body = await request.json() as { text?: unknown };
        } catch {
          return jsonError(400, "invalid", "Invalid speech request.");
        }

        if (typeof body.text !== "string") return jsonError(400, "invalid", "Invalid speech text.");
        const text = body.text.trim();
        if (!text || text.length > MAX_TEXT_LENGTH) return jsonError(400, "invalid", "Speech text is empty or too long.");

        try {
          const response = await fetch("https://ai.gateway.lovable.dev/v1/audio/speech", {
            method: "POST",
            headers: {
              Authorization: `Bearer ${apiKey}`,
              "Lovable-API-Key": apiKey,
              "X-Lovable-AIG-SDK": "tanstack-ai",
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              model: MODEL,
              input: text,
              voice: "ash",
              response_format: "mp3",
              instructions: "Habla en español latinoamericano con una voz masculina, clara, natural y animada. Mantén un ritmo conversacional y pronuncia correctamente los nombres.",
            }),
            signal: request.signal,
          });

          if (!response.ok) {
            await recordUsage({
              user_id: auth.userId,
              kind: "voice",
              provider: "lovable-ai",
              model: MODEL,
              status: "error",
              error: `gateway_http_${response.status}`,
            });
            console.error("voice speech gateway failed", response.status);
            return jsonError(response.status === 402 || response.status === 429 ? response.status : 502, "speech_unavailable", "Speech generation failed.");
          }

          const audio = await response.arrayBuffer();
          if (!audio.byteLength) {
            await recordUsage({ user_id: auth.userId, kind: "voice", provider: "lovable-ai", model: MODEL, status: "error", error: "empty_audio" });
            return jsonError(502, "speech_unavailable", "Speech generation failed.");
          }

          await recordUsage({ user_id: auth.userId, kind: "voice", provider: "lovable-ai", model: MODEL, status: "ok" });
          return new Response(audio, {
            headers: {
              "Content-Type": "audio/mpeg",
              "Cache-Control": "no-store",
              "Content-Length": String(audio.byteLength),
            },
          });
        } catch (error) {
          if (request.signal.aborted) return new Response(null, { status: 499 });
          console.error("voice speech route failed", error instanceof Error ? error.message : "unknown");
          await recordUsage({ user_id: auth.userId, kind: "voice", provider: "lovable-ai", model: MODEL, status: "error", error: "speech_request_failed" });
          return jsonError(502, "speech_unavailable", "Speech generation failed.");
        }
      },
    },
  },
});
