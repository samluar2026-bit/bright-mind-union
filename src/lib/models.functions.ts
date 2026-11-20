import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/** Public: real list of models currently available on the configured Groq account. */
export const getGroqModels = createServerFn({ method: "GET" }).handler(async () => {
  const key = process.env["GROQ_API_KEY"];
  if (!key) return { configured: false, models: [] as { id: string; owned_by?: string; context_window?: number }[], error: null as string | null };
  try {
    const { listGroqModels } = await import("@/lib/server/groq.server");
    const models = await listGroqModels(key);
    return {
      configured: true,
      models: models.filter((m) => m.active !== false).map((m) => ({ id: m.id, owned_by: m.owned_by, context_window: m.context_window })),
      error: null,
    };
  } catch (e) {
    return { configured: true, models: [], error: e instanceof Error ? e.message : "Error" };
  }
});

/** Admin: which provider secrets exist on the server (never their values). */
export const getProviderSecretStatus = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: isAdmin } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (!isAdmin) throw new Error("Forbidden");
    return {
      GROQ_API_KEY: Boolean(process.env["GROQ_API_KEY"]),
      LOVABLE_API_KEY: Boolean(process.env["LOVABLE_API_KEY"]),
    };
  });
