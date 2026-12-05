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
  const errors = logs.filter((log) => log.level === "error").length;
  const warnings = logs.filter((log) => log.level === "warning").length;
  const info = logs.filter((log) => log.level === "info").length;
  const aiOperations = logs.filter((log) => log.kind === "IA").length;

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
                <p className="text-sm text-muted-foreground">Diagnóstico automático y eventos en tiempo real</p>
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

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="glass rounded-2xl p-4">
            <p className="text-sm text-muted-foreground">Registros totales</p>
            <p className="mt-1 text-3xl font-bold tabular-nums">{logs.length}</p>
          </div>
          <div className="glass rounded-2xl p-4">
            <p className="text-sm text-muted-foreground">Errores</p>
            <p className="mt-1 text-3xl font-bold tabular-nums">{errors}</p>
          </div>
          <div className="glass rounded-2xl p-4">
            <p className="text-sm text-muted-foreground">Advertencias</p>
            <p className="mt-1 text-3xl font-bold tabular-nums">{warnings}</p>
          </div>
          <div className="glass rounded-2xl p-4">
            <p className="text-sm text-muted-foreground">Información</p>
            <p className="mt-1 text-3xl font-bold tabular-nums">{info}</p>
          </div>
          <div className="glass rounded-2xl p-4">
            <p className="text-sm text-muted-foreground">Operaciones IA</p>
            <p className="mt-1 text-3xl font-bold tabular-nums">{aiOperations}</p>
          </div>
        </div>

        <div className="rounded-2xl border border-amber-500/25 bg-amber-500/5 p-4 text-sm text-muted-foreground">
          <p className="font-semibold text-foreground">Qué comprueba automáticamente</p>
          <p className="mt-1">Al abrir la aplicación se revisa silenciosamente si el navegador ofrece síntesis de voz, voces instaladas, grabación, micrófono y AudioContext. Durante el uso también registra eventos de lectura, dictado, llamadas y operaciones de IA: inicio, finalización, fallos y etapas que no emiten una confirmación.</p>
          <p className="mt-2">Las operaciones de IA que siguen abiertas durante más de 120 segundos generan una advertencia. Si el flujo termina sin un evento final, se registra como operación incompleta y se muestra el motivo disponible en el panel de pensamiento. Los registros se guardan solo en este navegador; no se guarda el razonamiento privado ni el contenido de tus mensajes.</p>
        </div>

        {logs.length === 0 ? (
          <div className="glass rounded-2xl px-5 py-12 text-center">
            <CheckCircle2 className="mx-auto h-9 w-9 text-emerald-500" />
            <h2 className="mt-3 font-semibold">No se han detectado eventos</h2>
            <p className="mt-1 text-sm text-muted-foreground">Los diagnósticos aparecerán aquí mientras uses esta pestaña.</p>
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
  const levelLabel = log.level === "error" ? "Error" : log.level === "warning" ? "Advertencia" : "Información";
  const levelClass = log.level === "error"
    ? "bg-destructive/10 text-destructive"
    : log.level === "warning"
      ? "bg-amber-500/10 text-amber-600"
      : "bg-muted text-muted-foreground";

  return (
    <article className="glass overflow-hidden rounded-2xl border border-border/60 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <AlertTriangle className={`h-4 w-4 ${log.level === "error" ? "text-destructive" : log.level === "warning" ? "text-amber-500" : "text-muted-foreground"}`} />
          <span className="text-sm font-semibold">{log.kind}</span>
          <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${levelClass}`}>{levelLabel}</span>
        </div>
        <span className="flex items-center gap-1 text-xs text-muted-foreground">
          <Clock3 className="h-3.5 w-3.5" />
          {Number.isNaN(date.getTime()) ? log.timestamp : date.toLocaleString("es-PE")}
        </span>
      </div>
      {log.operation && <p className="mt-3 text-xs font-medium text-foreground">Operación: {log.operation}</p>}
      <p className={`break-words text-sm ${log.operation ? "mt-1" : "mt-3"}`}>{log.message}</p>
      {log.code && <p className="mt-2 text-xs text-muted-foreground">Código: <span className="font-mono">{log.code}</span></p>}
      {log.reason && (
        <div className="mt-3 rounded-lg bg-muted/60 p-3">
          <p className="text-xs font-semibold text-foreground">Motivo probable</p>
          <p className="mt-1 break-words text-xs text-muted-foreground">{log.reason}</p>
        </div>
      )}
      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 border-t border-border/60 pt-3 text-xs text-muted-foreground">
        <span>Ruta: {log.route}</span>
        <span>Origen: {log.location}</span>
      </div>
    </article>
  );
}
