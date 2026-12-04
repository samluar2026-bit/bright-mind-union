import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { AlertTriangle, Bug, CheckCircle2, Clock3, RefreshCw, Trash2 } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { Button } from "@/components/ui/button";
import {
  clearClientErrorLogs,
  getClientErrorLogs,
  subscribeToClientErrorLogs,
  type ClientErrorLog,
} from "@/lib/client-error-logs";

export const Route = createFileRoute("/_authenticated/logs")({
  head: () => ({
    meta: [
      { title: "Logs de errores — POWERFUL AI" },
      { name: "description", content: "Diagnóstico en tiempo real de errores detectados por este navegador." },
    ],
  }),
  component: LogsPage,
});

function LogsPage() {
  const [logs, setLogs] = useState<ClientErrorLog[]>([]);

  useEffect(() => {
    const refresh = () => setLogs(getClientErrorLogs());
    refresh();
    return subscribeToClientErrorLogs(refresh);
  }, []);

  const refresh = () => setLogs(getClientErrorLogs());
  const clear = () => {
    clearClientErrorLogs();
    refresh();
  };

  return (
    <AppShell>
      <section className="space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-destructive/10 text-destructive">
                <Bug className="h-5 w-5" />
              </span>
              <div>
                <h1 className="text-2xl font-bold">Logs de errores</h1>
                <p className="text-sm text-muted-foreground">Diagnóstico del navegador en tiempo real</p>
              </div>
            </div>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={refresh}>
              <RefreshCw className="mr-2 h-4 w-4" /> Actualizar
            </Button>
            <Button variant="outline" size="sm" onClick={clear} disabled={logs.length === 0}>
              <Trash2 className="mr-2 h-4 w-4" /> Limpiar
            </Button>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="glass rounded-2xl p-4">
            <p className="text-sm text-muted-foreground">Errores guardados en este navegador</p>
            <p className="mt-1 text-3xl font-bold tabular-nums">{logs.length}</p>
          </div>
          <div className="glass rounded-2xl p-4">
            <p className="flex items-center gap-2 text-sm text-muted-foreground">
              <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" /> Captura activa
            </p>
            <p className="mt-1 text-sm font-medium">Los nuevos errores aparecen automáticamente</p>
          </div>
        </div>

        <div className="rounded-2xl border border-amber-500/25 bg-amber-500/5 p-4 text-sm text-muted-foreground">
          <p className="font-semibold text-foreground">Alcance del registro</p>
          <p className="mt-1">Se registran errores JavaScript, promesas rechazadas, llamadas a console.error y respuestas HTTP fallidas detectadas por esta pestaña. Los registros se guardan solo en este navegador. No son los registros internos del servidor ni muestran errores que el navegador no pueda observar.</p>
        </div>

        {logs.length === 0 ? (
          <div className="glass rounded-2xl px-5 py-12 text-center">
            <CheckCircle2 className="mx-auto h-9 w-9 text-emerald-500" />
            <h2 className="mt-3 font-semibold">No se han detectado errores</h2>
            <p className="mt-1 text-sm text-muted-foreground">Mientras uses esta pestaña, los errores que se detecten aparecerán aquí.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {logs.map((log) => (
              <ErrorCard key={log.id} log={log} />
            ))}
          </div>
        )}
      </section>
    </AppShell>
  );
}

function ErrorCard({ log }: { log: ClientErrorLog }) {
  const date = new Date(log.timestamp);
  return (
    <article className="glass overflow-hidden rounded-2xl border border-destructive/15 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 text-destructive" />
          <span className="text-sm font-semibold">{log.kind}</span>
          <span className="rounded-full bg-destructive/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-destructive">Error</span>
        </div>
        <span className="flex items-center gap-1 text-xs text-muted-foreground">
          <Clock3 className="h-3.5 w-3.5" />
          {Number.isNaN(date.getTime()) ? log.timestamp : date.toLocaleString("es-PE")}
        </span>
      </div>
      <p className="mt-3 break-words text-sm">{log.message}</p>
      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 border-t border-border/60 pt-3 text-xs text-muted-foreground">
        <span>Ruta: {log.route}</span>
        <span>Origen: {log.location}</span>
      </div>
    </article>
  );
}
