import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

const UpdateBody = z.object({ enabled: z.boolean() });
const DeleteBody = z.object({ id: z.string().uuid().optional(), all: z.boolean().optional() });

export const Route = createFileRoute("/api/memory")({
  server: { handlers: {
    GET: async ({ request }) => {
      const { authenticate, jsonError } = await import("@/lib/server/auth.server");
      const auth = await authenticate(request);
      if (!auth) return jsonError(401, "unauthorized", "Inicia sesión para ver tus recuerdos.");
      if (auth.isAnonymous) return jsonError(403, "guest", "La memoria solo está disponible para cuentas registradas.");
      try {
        const db = auth.client as any;
        const [{ data: setting }, { data: memories, error }] = await Promise.all([
          db.from("user_memory_settings").select("enabled").eq("user_id", auth.userId).maybeSingle(),
          db.from("user_memories").select("id,content,created_at").eq("user_id", auth.userId).order("created_at", { ascending: false }).limit(30),
        ]);
        if (error) throw error;
        return Response.json({ enabled: setting?.enabled === true, memories: memories ?? [] });
      } catch { return jsonError(503, "memory_unavailable", "La memoria no está disponible temporalmente."); }
    },
    PATCH: async ({ request }) => {
      const { authenticate, jsonError } = await import("@/lib/server/auth.server");
      const auth = await authenticate(request);
      if (!auth) return jsonError(401, "unauthorized", "Inicia sesión para cambiar este ajuste.");
      if (auth.isAnonymous) return jsonError(403, "guest", "La memoria solo está disponible para cuentas registradas.");
      let body: z.infer<typeof UpdateBody>;
      try { body = UpdateBody.parse(await request.json()); } catch { return jsonError(400, "invalid", "Ajuste no válido."); }
      try {
        const db = auth.client as any;
        const { error } = await db.from("user_memory_settings").upsert({ user_id: auth.userId, enabled: body.enabled, updated_at: new Date().toISOString() }, { onConflict: "user_id" });
        if (error) throw error;
        const { data: memories, error: readError } = await db.from("user_memories").select("id,content,created_at").eq("user_id", auth.userId).order("created_at", { ascending: false }).limit(30);
        if (readError) throw readError;
        return Response.json({ enabled: body.enabled, memories: memories ?? [] });
      } catch { return jsonError(503, "memory_unavailable", "No se pudo guardar el ajuste de memoria."); }
    },
    DELETE: async ({ request }) => {
      const { authenticate, jsonError } = await import("@/lib/server/auth.server");
      const auth = await authenticate(request);
      if (!auth) return jsonError(401, "unauthorized", "Inicia sesión para borrar recuerdos.");
      if (auth.isAnonymous) return jsonError(403, "guest", "La memoria solo está disponible para cuentas registradas.");
      let body: z.infer<typeof DeleteBody>;
      try { body = DeleteBody.parse(await request.json()); } catch { return jsonError(400, "invalid", "Solicitud no válida."); }
      if (!body.all && !body.id) return jsonError(400, "invalid", "Selecciona un recuerdo.");
      try {
        const db = auth.client as any;
        let query = db.from("user_memories").delete().eq("user_id", auth.userId);
        if (!body.all) query = query.eq("id", body.id);
        const { error } = await query;
        if (error) throw error;
        const [{ data: memories, error: readError }, { data: setting }] = await Promise.all([
          db.from("user_memories").select("id,content,created_at").eq("user_id", auth.userId).order("created_at", { ascending: false }).limit(30),
          db.from("user_memory_settings").select("enabled").eq("user_id", auth.userId).maybeSingle(),
        ]);
        if (readError) throw readError;
        return Response.json({ enabled: setting?.enabled === true, memories: memories ?? [] });
      } catch { return jsonError(503, "memory_unavailable", "No se pudieron borrar los recuerdos."); }
    },
  } },
});
