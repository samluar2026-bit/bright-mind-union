import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

const Body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("create"), content: z.string().trim().min(1).max(50000) }),
  z.object({ action: z.literal("revoke"), token: z.string().uuid() }),
]);

export const Route = createFileRoute("/api/shared-response")({
  server: {
    handlers: {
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

        const db = auth.client as any;
        if (body.action === "create") {
          const { data, error } = await db.from("shared_responses")
            .insert({ created_by: auth.userId, content: body.content })
            .select("token,expires_at").single();
          if (error || !data) {
            console.error("Shared response create failed", error?.message);
            return Response.json({ error: "create_failed", message: "No se pudo crear el enlace." }, { status: 503 });
          }
          return Response.json({ token: data.token, expiresAt: data.expires_at }, { headers: { "Cache-Control": "no-store" } });
        }

        const { data, error } = await db.from("shared_responses")
          .update({ revoked_at: new Date().toISOString() })
          .eq("token", body.token).eq("created_by", auth.userId).is("revoked_at", null)
          .select("token").maybeSingle();
        if (error || !data) return Response.json({ error: "revoke_failed", message: "No se pudo revocar el enlace." }, { status: 404 });
        return Response.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
      },
    },
  },
});
