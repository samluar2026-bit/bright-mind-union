import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

export type Authed = { client: SupabaseClient<Database>; userId: string; email?: string | undefined; isAnonymous: boolean };

function shimFetch(key: string): typeof fetch {
  return (input, init) => {
    const h = new Headers(init?.headers);
    if (key.startsWith("sb_") && h.get("Authorization") === `Bearer ${key}`) h.delete("Authorization");
    h.set("apikey", key);
    return fetch(input, { ...init, headers: h });
  };
}

/** Verifies the bearer token of a server-route request and returns an RLS-scoped client. */
export async function authenticate(request: Request): Promise<Authed | null> {
  const header = request.headers.get("authorization") ?? "";
  if (!header.startsWith("Bearer ")) return null;
  const token = header.slice(7).trim();
  if (token.split(".").length !== 3) return null;
  const url = process.env["SUPABASE_URL"];
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
  if (!url || !key) return null;
  const client = createClient<Database>(url, key, {
    global: { fetch: shimFetch(key), headers: { Authorization: `Bearer ${token}` } },
    auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await client.auth.getClaims(token);
  if (error || !data?.claims?.sub) return null;
  return { client, userId: data.claims.sub, email: (data.claims as { email?: string }).email, isAnonymous: (data.claims as { is_anonymous?: boolean }).is_anonymous === true };
}

export type PlanRow = Database["public"]["Tables"]["plans"]["Row"];
export type Usage = { messages_month: number; tools_today: number; images_month: number; last_minute: number; plan_id: string };

export async function loadPlanContext(client: SupabaseClient<Database>) {
  const [{ data: usageRaw }, { data: settingsRows }] = await Promise.all([
    client.rpc("my_usage"),
    client.from("system_settings").select("key,value"),
  ]);
  const usage = (usageRaw ?? {}) as unknown as Usage;
  const { data: plan } = await client.from("plans").select("*").eq("id", usage.plan_id).maybeSingle();
  const settings: Record<string, unknown> = {};
  for (const r of settingsRows ?? []) settings[r.key] = r.value;
  return { usage, plan: plan as PlanRow | null, settings };
}

export async function recordUsage(row: {
  user_id: string;
  kind: string;
  provider?: string;
  model?: string | null | undefined;
  tool_slug?: string | null;
  tokens_in?: number;
  tokens_out?: number;
  status?: string;
  error?: string | null;
}) {
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("usage_records").insert({ ...row, model: row.model ?? null });
    if (error) console.error("usage insert failed", error.message);
  } catch (e) {
    console.error("usage insert failed", e);
  }
}

export function jsonError(status: number, code: string, message: string, extra: Record<string, unknown> = {}) {
  return Response.json({ error: code, message, ...extra }, { status });
}
