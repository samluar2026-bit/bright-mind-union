import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

const Body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("create"), content: z.string().trim().min(1).max(50000) }),
  z.object({ action: z.literal("revoke"), token: z.string().uuid() }),
]);

export const Route = createFileRoute("/api/shared-response")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const token = new URL(request.url).searchParams.get("token") ?? "";
        if (!z.string().uuid().safeParse(token).success) {
          return Response.json({ error: "invalid_token", message: "El enlace no es válido." }, { status: 400 });
        }
        try {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const { data, error } = await (supabaseAdmin as any)
            .from("chat_shared_responses")
            .select("content,expires_at")
            .eq("token", token)
            .is("revoked_at", null)
            .gt("expires_at", new Date().toISOString())
            .maybeSingle();
          if (error) {
            console.error("Shared response lookup failed", error.message);
            return Response.json({ error: "lookup_failed", message: "No se pudo cargar el enlace." }, { status: 503 });
          }
          if (!data) return Response.json({ error: "not_found", message: "Este enlace ya no está disponible." }, { status: 404 });
          return Response.json({ content: data.content, expiresAt: data.expires_at }, { headers: { "Cache-Control": "no-store" } });
        } catch (error) {
          console.error("Shared response lookup unavailable", error);
          return Response.json({ error: "database_unavailable", message: "El servicio de enlaces no está disponible." }, { status: 503 });
        }
      },
      POST: async ({ request }) => {
        const origin = request.headers.get("origin");
        if (origin && origin !== new URL(request.url).origin) {
          return Response.json({ error: "origin", message: "Solicitud no permitida." }, { status: 403 });
        }
        const { authenticate } = await import("@/lib/server/auth.server");
        const auth = await authenticate(request);
        if (!auth) return Response.json({ error: "unauthorized", message: "Inicia sesión para compartir una respuesta." }, { status: 401 });

        let body: z.infer<typeof Body>;
        try { body = Body.parse(await request.json()); }
        catch { return Response.json({ error: "invalid", message: "La solicitud no es válida." }, { status: 400 }); }

        try {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const db = supabaseAdmin as any;
          if (body.action === "create") {
            const { data, error } = await db.from("chat_shared_responses")
              .insert({ created_by: auth.userId, content: body.content })
              .select("token,expires_at").single();
            if (error || !data) {
              const diagnostic = {
                code: error?.code ?? "NO_ROW_RETURNED",
                message: String(error?.message ?? "Supabase no devolvió el registro creado.").replace(/(Bearer\\s+)[^\\s]+/gi, "$1[redacted]").slice(0, 400),
                details: String(error?.details ?? "").slice(0, 400),
                hint: String(error?.hint ?? "").slice(0, 300),
              };
              console.error("Shared response create failed", diagnostic);
              return Response.json({
                error: "create_failed",
                message: `No se pudo crear el enlace. [${diagnostic.code}] ${diagnostic.message}`,
                diagnostic: { code: diagnostic.code },
              }, { status: 503, headers: { "Cache-Control": "no-store" } });
            }
            return Response.json({ token: data.token, expiresAt: data.expires_at }, { headers: { "Cache-Control": "no-store" } });
          }

          const { data, error } = await db.from("chat_shared_responses")
            .update({ revoked_at: new Date().toISOString() })
            .eq("token", body.token).eq("created_by", auth.userId).is("revoked_at", null)
            .select("token").maybeSingle();
          if (error || !data) return Response.json({ error: "revoke_failed", message: "No se pudo revocar el enlace." }, { status: 404 });
          return Response.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
        } catch (error) {
          console.error("Shared response write unavailable", error);
          return Response.json({ error: "database_unavailable", message: "El servicio de enlaces no está disponible." }, { status: 503 });
        }
      },
    },
  },
});
