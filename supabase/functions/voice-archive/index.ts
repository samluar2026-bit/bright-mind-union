import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const BRIGHT_AUTH_URL = "https://ffftgelnpqvurqymckhf.supabase.co";
const BRIGHT_AUTH_KEY = "sb_publishable_neQ5Htob-UbDRX6cypaj_A_aeT-vsg7";

function corsHeaders(origin: string | null) {
  const allowed = origin === "https://bright-mind-union.lovable.app"
    || (origin ? (() => { try { const host = new URL(origin).hostname; return host.endsWith(".lovable.app") || host.endsWith(".lovableproject.com") || host === "localhost"; } catch { return false; } })() : false);
  return {
    "Access-Control-Allow-Origin": allowed && origin ? origin : "https://bright-mind-union.lovable.app",
    "Access-Control-Allow-Headers": "authorization, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
}

function json(data: unknown, status: number, headers: Record<string, string>) {
  return new Response(JSON.stringify(data), { status, headers: { ...headers, "Content-Type": "application/json" } });
}

Deno.serve(async (req: Request) => {
  const headers = corsHeaders(req.headers.get("origin"));
  if (req.method === "OPTIONS") return new Response("ok", { headers });
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405, headers);

  try {
    const authHeader = req.headers.get("authorization") ?? "";
    const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
    if (!token || token.split(".").length !== 3) return json({ error: "unauthorized" }, 401, headers);

    const identityResponse = await fetch(`${BRIGHT_AUTH_URL}/auth/v1/user`, {
      headers: { apikey: BRIGHT_AUTH_KEY, Authorization: `Bearer ${token}` },
    });
    if (!identityResponse.ok) return json({ error: "invalid_bright_session" }, 401, headers);
    const identity = await identityResponse.json() as { id?: string };
    if (!identity.id) return json({ error: "invalid_bright_identity" }, 401, headers);

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const secretKeysRaw = Deno.env.get("SUPABASE_SECRET_KEYS");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    let secretKey = serviceRoleKey;
    if (secretKeysRaw) {
      try {
        const keys = JSON.parse(secretKeysRaw) as Record<string, string>;
        secretKey = keys.default || Object.values(keys)[0] || secretKey;
      } catch { /* fall back to legacy service role key */ }
    }
    if (!supabaseUrl || !secretKey) return json({ error: "server_not_configured" }, 500, headers);

    const admin = createClient(supabaseUrl, secretKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const body = await req.json() as {
      action?: string;
      conversationId?: string;
      title?: string;
      role?: string;
      content?: string;
    };

    if (body.action === "start") {
      const { data, error } = await admin.from("voice_conversations")
        .insert({ user_id: identity.id, title: (body.title || "Llamada de voz").slice(0, 120) })
        .select("id").single();
      if (error) return json({ error: "conversation_create_failed" }, 500, headers);
      return json({ conversationId: data.id }, 200, headers);
    }

    const conversationId = body.conversationId;
    if (!conversationId || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(conversationId)) {
      return json({ error: "invalid_conversation_id" }, 400, headers);
    }
    const { data: conversation, error: lookupError } = await admin.from("voice_conversations")
      .select("id").eq("id", conversationId).eq("user_id", identity.id).maybeSingle();
    if (lookupError || !conversation) return json({ error: "conversation_not_found" }, 404, headers);

    if (body.action === "message") {
      if ((body.role !== "user" && body.role !== "assistant") || typeof body.content !== "string" || !body.content.trim() || body.content.length > 16000) {
        return json({ error: "invalid_message" }, 400, headers);
      }
      const { error } = await admin.from("voice_messages").insert({
        conversation_id: conversationId,
        user_id: identity.id,
        role: body.role,
        content: body.content.trim(),
        input_mode: "voice",
      });
      if (error) return json({ error: "message_save_failed" }, 500, headers);
      await admin.from("voice_conversations").update({ updated_at: new Date().toISOString() }).eq("id", conversationId);
      return json({ ok: true }, 200, headers);
    }

    if (body.action === "end") {
      const { error } = await admin.from("voice_conversations")
        .update({ status: "ended", ended_at: new Date().toISOString(), updated_at: new Date().toISOString() })
        .eq("id", conversationId).eq("user_id", identity.id);
      if (error) return json({ error: "conversation_end_failed" }, 500, headers);
      return json({ ok: true }, 200, headers);
    }

    return json({ error: "invalid_action" }, 400, headers);
  } catch (error) {
    console.error("voice-archive failed", error instanceof Error ? error.message : "unknown error");
    return json({ error: "internal_error" }, 500, headers);
  }
});
