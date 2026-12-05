import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Brain, Check, Loader2, Trash2, Zap } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { recordClientMemoryDiagnostic } from "@/lib/client-error-logs";

type Memory = { id: string; content: string; created_at: string };

export const Route = createFileRoute("/_authenticated/settings")({
  head: () => ({ meta: [{ title: "Configuración — POWERFUL AI" }, { name: "description", content: "Configuración en POWERFUL AI." }] }),
  component: SettingsPage,
});

function SettingsPage() {
  const [enabled, setEnabled] = useState(false);
  const [memories, setMemories] = useState<Memory[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const request = async (method: "GET" | "PATCH" | "DELETE", body?: unknown) => {
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    if (!token) throw new Error("Inicia sesión para administrar tu memoria.");
    let response: Response;
    try {
      response = await fetch("/api/memory", { method, headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "Error de conexión desconocido";
      recordClientMemoryDiagnostic({
        operation: `Memoria ${method}`,
        level: "error",
        message: `La solicitud de memoria no llegó a recibir respuesta: ${message}`,
        reason: "No se recibió respuesta de /api/memory. Puede ser un problema de conexión, una interrupción del servidor o una solicitud cancelada.",
        code: "NETWORK_OR_ABORT",
      });
      throw cause;
    }
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      const code = typeof payload.code === "string" ? payload.code : `HTTP_${response.status}`;
      const message = typeof payload.message === "string" ? payload.message : "No se pudo actualizar la memoria.";
      const reason = response.status === 401
        ? "La API rechazó la solicitud por autenticación. Revisa si la sesión sigue vigente."
        : response.status === 403
          ? "La API rechazó la solicitud por autorización."
          : response.status === 503
            ? "La API de memoria no pudo completar la operación. El registro del servidor contiene el error interno si falló la consulta a Supabase."
            : `La API de memoria respondió con HTTP ${response.status}.`;
      recordClientMemoryDiagnostic({
        operation: `Memoria ${method}`,
        level: response.status >= 500 ? "error" : "warning",
        message,
        reason,
        code,
      });
      throw new Error(message);
    }
    if (method === "PATCH") {
      recordClientMemoryDiagnostic({
        operation: "Guardar ajuste de memoria",
        level: "info",
        message: `Ajuste de memoria guardado correctamente: ${body && typeof body === "object" && "enabled" in body && body.enabled === true ? "activado" : "desactivado"}.`,
        code: "MEMORY_SETTING_SAVED",
      });
    }
    return payload as { enabled: boolean; memories: Memory[] };
  };

  useEffect(() => {
    let active = true;
    request("GET").then((data) => { if (active) { setEnabled(data.enabled); setMemories(data.memories); } })
      .catch((e) => active && setError(e instanceof Error ? e.message : "No se pudo cargar la memoria."))
      .finally(() => active && setLoading(false));
    return () => { active = false; };
  }, []);

  const toggle = async (next: boolean) => {
    setSaving(true); setError("");
    try { const data = await request("PATCH", { enabled: next }); setEnabled(data.enabled); setMemories(data.memories); }
    catch (e) { setError(e instanceof Error ? e.message : "No se pudo guardar el ajuste."); }
    finally { setSaving(false); }
  };
  const deleteMemory = async (id: string) => {
    setSaving(true); setError("");
    try { const data = await request("DELETE", { id }); setMemories(data.memories); }
    catch (e) { setError(e instanceof Error ? e.message : "No se pudo borrar el recuerdo."); }
    finally { setSaving(false); }
  };
  const deleteAll = async () => {
    if (!memories.length || !window.confirm("¿Borrar todos tus recuerdos? Esta acción no se puede deshacer.")) return;
    setSaving(true); setError("");
    try { const data = await request("DELETE", { all: true }); setMemories(data.memories); }
    catch (e) { setError(e instanceof Error ? e.message : "No se pudieron borrar los recuerdos."); }
    finally { setSaving(false); }
  };

  return <main className="mx-auto w-full max-w-3xl space-y-6 px-4 py-8 sm:px-6">
    <div><h1 className="text-2xl font-semibold tracking-tight">Configuración</h1><p className="mt-1 text-sm text-muted-foreground">Controla cómo POWERFUL AI utiliza tu información.</p></div>
    <section className="overflow-hidden rounded-2xl border border-blue-200 bg-white text-slate-900 shadow-sm dark:border-blue-900/70 dark:bg-slate-950 dark:text-slate-100">
      <div className="flex flex-col items-center px-5 pb-5 pt-6 text-center">
        <Zap className="mb-[-2px] h-4 w-4 fill-blue-500 text-blue-500" aria-hidden="true" />
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-blue-600 dark:bg-blue-950/70 dark:text-blue-300"><Brain className="h-8 w-8" strokeWidth={1.8} aria-hidden="true" /></div>
        <h2 className="mt-4 text-lg font-semibold">Memoria inteligente</h2>
        <p className="mt-1 max-w-lg text-sm text-slate-600 dark:text-slate-300">Guarda memoria para mejorar a PowerfulAI.</p>
        <p className="mt-1 max-w-lg text-sm text-slate-500 dark:text-slate-400">Actívalo y recuerda mucho mejor. La IA conservará los textos y detalles importantes que decida recordar.</p>
        <div className="mt-5 flex w-full max-w-md items-center justify-between rounded-xl border border-blue-100 bg-blue-50/70 px-4 py-3 dark:border-blue-900/60 dark:bg-blue-950/30">
          <div className="text-left"><p className="text-sm font-medium">Activar memoria inteligente</p><p className="text-xs text-slate-500 dark:text-slate-400">{enabled ? "La memoria está activada" : "Desactivada por defecto"}</p></div>
          {loading ? <Loader2 className="h-5 w-5 animate-spin text-blue-500" /> : <Switch checked={enabled} disabled={saving} onCheckedChange={toggle} aria-label="Activar memoria inteligente" />}
        </div>
        <p className="mt-3 max-w-md text-xs text-slate-500 dark:text-slate-400">Solo se guardan preferencias y detalles útiles no sensibles. Puedes apagarla o borrar tus recuerdos cuando quieras. Al apagarla, los recuerdos existentes se conservan, pero no se usan.</p>
      </div>
    </section>
    <section className="rounded-2xl border border-border bg-card p-5">
      <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-semibold">Tus recuerdos</h2><p className="mt-1 text-sm text-muted-foreground">Revisa o elimina lo que la IA haya decidido recordar.</p></div>
        <Button variant="outline" size="sm" disabled={saving || memories.length === 0} onClick={deleteAll}><Trash2 className="mr-2 h-4 w-4" /> Borrar todos</Button></div>
      {loading ? <div className="flex items-center gap-2 py-8 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Cargando recuerdos…</div> : memories.length ?
        <ul className="mt-4 divide-y divide-border">{memories.map((memory) => <li key={memory.id} className="flex items-start gap-3 py-3"><Check className="mt-0.5 h-4 w-4 shrink-0 text-blue-500" /><p className="min-w-0 flex-1 text-sm">{memory.content}</p><Button variant="ghost" size="icon" className="h-8 w-8 shrink-0" disabled={saving} onClick={() => deleteMemory(memory.id)} aria-label="Borrar recuerdo"><Trash2 className="h-4 w-4" /></Button></li>)}</ul> :
        <p className="py-8 text-center text-sm text-muted-foreground">Todavía no hay recuerdos guardados.</p>}
      {error && <p role="alert" className="mt-3 text-sm text-destructive">{error}</p>}
    </section>
  </main>;
}
