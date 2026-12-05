import { createFileRoute } from "@tanstack/react-router";
import { useAuth } from "@/hooks/use-auth";
import { useSmartMemory } from "@/hooks/use-smart-memory";
import { Brain, Check, Loader2, Trash2, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";

export const Route = createFileRoute("/_authenticated/settings")({
  head: () => ({ meta: [{ title: "Configuración — POWERFUL AI" }, { name: "description", content: "Configuración en POWERFUL AI." }] }),
  component: SettingsPage,
});

function SettingsPage() {
  const { user } = useAuth();
  const memoryUserId = user && !(user as { is_anonymous?: boolean }).is_anonymous ? user.id : undefined;
  const {
    enabled,
    memories,
    loading,
    saving,
    error,
    setEnabled: updateEnabled,
    deleteMemory,
    deleteAll,
  } = useSmartMemory(memoryUserId);

  const toggle = async (next: boolean) => {
    await updateEnabled(next);
  };

  return <main className="mx-auto w-full max-w-3xl space-y-6 px-4 py-8 sm:px-6">
    <div><h1 className="text-2xl font-semibold tracking-tight">Configuración</h1><p className="mt-1 text-sm text-muted-foreground">Controla cómo POWERFUL AI utiliza tu información.</p></div>
    <section className="overflow-hidden rounded-2xl border border-blue-200 bg-white text-slate-900 shadow-sm dark:border-blue-900/70 dark:bg-slate-950 dark:text-slate-100">
      <div className="flex flex-col items-center px-5 pb-5 pt-6 text-center">
        <Zap className="mb-[-2px] h-4 w-4 fill-blue-500 text-blue-500" aria-hidden="true" />
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-blue-600 dark:bg-blue-950/70 dark:text-blue-300"><Brain className="h-8 w-8" strokeWidth={1.8} aria-hidden="true" /></div>
        <h2 className="mt-4 text-lg font-semibold">Memoria inteligente</h2>
        <p className="mt-1 max-w-lg text-sm text-slate-600 dark:text-slate-300">Guarda recuerdos útiles en este navegador, sin usar una base de datos externa.</p>
        <p className="mt-1 max-w-lg text-sm text-slate-500 dark:text-slate-400">Actívalo y recuerda mucho mejor. Los recuerdos se almacenan localmente en IndexedDB y pueden usarse en tus próximas conversaciones desde este dispositivo.</p>
        <div className="mt-5 flex w-full max-w-md items-center justify-between rounded-xl border border-blue-100 bg-blue-50/70 px-4 py-3 dark:border-blue-900/60 dark:bg-blue-950/30">
          <div className="text-left"><p className="text-sm font-medium">Activar memoria inteligente</p><p className="text-xs text-slate-500 dark:text-slate-400">{enabled ? "La memoria está activada" : "Desactivada"}</p></div>
          {loading ? <Loader2 className="h-5 w-5 animate-spin text-blue-500" /> : <Switch checked={enabled} disabled={saving || !memoryUserId} onCheckedChange={toggle} aria-label="Activar memoria inteligente" />}
        </div>
        <p className="mt-3 max-w-md text-xs text-slate-500 dark:text-slate-400">Solo se guardan preferencias y detalles útiles no sensibles. Puedes apagarla o borrar tus recuerdos cuando quieras. Los datos no se sincronizan con otros dispositivos y pueden perderse si borras el almacenamiento del navegador.</p>
      </div>
    </section>
    <section className="rounded-2xl border border-border bg-card p-5">
      <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-semibold">Tus recuerdos</h2><p className="mt-1 text-sm text-muted-foreground">Revisa o elimina lo que la IA haya decidido recordar.</p></div>
        <Button variant="outline" size="sm" disabled={saving || memories.length === 0} onClick={() => void deleteAll()}><Trash2 className="mr-2 h-4 w-4" /> Borrar todos</Button></div>
      {loading ? <div className="flex items-center gap-2 py-8 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Cargando recuerdos…</div> : memories.length ?
        <ul className="mt-4 divide-y divide-border">{memories.map((memory) => <li key={memory.id} className="flex items-start gap-3 py-3"><Check className="mt-0.5 h-4 w-4 shrink-0 text-blue-500" /><p className="min-w-0 flex-1 text-sm">{memory.content}</p><Button variant="ghost" size="icon" className="h-8 w-8 shrink-0" disabled={saving} onClick={() => void deleteMemory(memory.id)} aria-label="Borrar recuerdo"><Trash2 className="h-4 w-4" /></Button></li>)}</ul> :
        <p className="py-8 text-center text-sm text-muted-foreground">Todavía no hay recuerdos guardados.</p>}
      {error && <p role="alert" className="mt-3 text-sm text-destructive">{error}</p>}
    </section>
  </main>;
}
