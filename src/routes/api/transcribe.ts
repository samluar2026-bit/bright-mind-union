import { createFileRoute } from "@tanstack/react-router";

const MAX_BYTES = 24 * 1024 * 1024;
const MODELS = ["whisper-large-v3-turbo", "whisper-large-v3"];

// Voice dictation for the chat: the recorded audio is transcribed by Groq Whisper (server-side key).
export const Route = createFileRoute("/api/transcribe")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { authenticate, jsonError } = await import("@/lib/server/auth.server");
        const auth = await authenticate(request);
        if (!auth) return jsonError(401, "unauthorized", "Inicia sesión para dictar por voz.");
        const apiKey = process.env["GROQ_API_KEY"];
        if (!apiKey) return jsonError(503, "not_configured", "El dictado por voz necesita configuración (falta la clave de Groq).");

        let file: File | null = null;
        let language = "";
        try {
          const form = await request.formData();
          const f = form.get("audio");
          file = f instanceof File ? f : null;
          language = String(form.get("language") ?? "");
        } catch {
          return jsonError(400, "invalid", "Audio no válido.");
        }
        if (!file || file.size < 200) return jsonError(400, "empty", "No se escuchó nada. Intenta de nuevo.");
        if (file.size > MAX_BYTES) return jsonError(413, "too_big", "La grabación es muy larga. Graba menos de 10 minutos.");
        if (!/^audio\/|^video\/webm/.test(file.type || "audio/webm")) return jsonError(400, "bad_type", "Formato de audio no admitido.");

        let last = "";
        for (const model of MODELS) {
          const fd = new FormData();
          fd.append("file", file, file.name || "voz.webm");
          fd.append("model", model);
          fd.append("response_format", "json");
          fd.append("temperature", "0");
          if (/^[a-z]{2}$/.test(language)) fd.append("language", language);
          const res = await fetch("https://api.groq.com/openai/v1/audio/transcriptions", {
            method: "POST",
            headers: { Authorization: `Bearer ${apiKey}` },
            body: fd,
          });
          if (res.ok) {
            const json = (await res.json()) as { text?: string };
            return Response.json({ text: (json.text ?? "").trim() });
          }
          last = `${res.status} ${(await res.text().catch(() => "")).slice(0, 300)}`;
          console.error("transcribe failed", model, last);
          if (res.status === 401 || res.status === 403) break;
        }
        return jsonError(502, "provider", "No se pudo pasar tu voz a texto ahorita. Intenta de nuevo en un momento.");
      },
    },
  },
});
