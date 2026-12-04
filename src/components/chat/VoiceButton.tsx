import { useEffect, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { recordClientVoiceDiagnostic } from "@/lib/client-error-logs";
import { cn } from "@/lib/utils";

/** Microphone with speed lines (brand icon for voice dictation). */
export function MicSpeedIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      <rect x="10" y="2.5" width="6" height="11" rx="3" />
      <path d="M19 10.5a6 6 0 0 1-12 0" />
      <path d="M13 16.5v4" />
      <path d="M10 20.5h6" />
      <path d="M2 6h4" opacity=".9" />
      <path d="M1 9.5h4" opacity=".7" />
      <path d="M2.5 13h3" opacity=".5" />
    </svg>
  );
}

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

/** Records the user's voice and turns it into text (appended to the message box). */
export function VoiceButton({ onText, disabled, language }: { onText: (t: string) => void; disabled?: boolean; language?: string }) {
  const [state, setState] = useState<"idle" | "rec" | "busy">("idle");
  const [secs, setSecs] = useState(0);
  const recRef = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => () => {
    if (timer.current) clearInterval(timer.current);
    recRef.current?.stream.getTracks().forEach((t) => t.stop());
  }, []);

  const send = async (blob: Blob) => {
    setState("busy");
    recordClientVoiceDiagnostic(`Dictado: se envía audio. bytes=${blob.size}; tipo=${blob.type || "desconocido"}`);
    try {
      const { data } = await supabase.auth.getSession();
      const fd = new FormData();
      const ext = blob.type.includes("mp4") ? "mp4" : blob.type.includes("ogg") ? "ogg" : "webm";
      fd.append("audio", new File([blob], `voz.${ext}`, { type: blob.type || "audio/webm" }));
      if (language && language !== "auto") fd.append("language", language.slice(0, 2).toLowerCase());
      const res = await fetch("/api/transcribe", { method: "POST", headers: { Authorization: `Bearer ${data.session?.access_token ?? ""}` }, body: fd });
      const json = (await res.json().catch(() => ({}))) as { text?: string; message?: string };
      if (!res.ok) {
        recordClientVoiceDiagnostic(`Dictado: transcripción respondió HTTP ${res.status}. ${json.message ?? "Sin mensaje del servidor."}`, "error");
        throw new Error(json.message ?? `No se pudo pasar tu voz a texto (HTTP ${res.status}).`);
      }
      if (json.text) {
        recordClientVoiceDiagnostic(`Dictado: transcripción correcta. caracteres=${json.text.length}`);
        onText(json.text);
      } else {
        recordClientVoiceDiagnostic("Dictado: el servidor respondió correctamente, pero no detectó palabras.", "warning");
        toast.message("No se escuchó nada. Habla un poquito más cerca del micro.");
      }
    } catch (error) {
      recordClientVoiceDiagnostic(`Dictado: fallo al enviar o transcribir. ${error instanceof Error ? error.message : String(error)}`, "error");
      toast.error(error instanceof Error ? error.message : "No se pudo pasar tu voz a texto.");
    }
    setState("idle");
  };

  const start = async () => {
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      recordClientVoiceDiagnostic("Dictado no disponible: falta getUserMedia o MediaRecorder.", "error");
      toast.error("Tu navegador no permite grabar voz.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      const type = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg"].find((t) => MediaRecorder.isTypeSupported(t));
      const rec = new MediaRecorder(stream, type ? { mimeType: type } : undefined);
      recordClientVoiceDiagnostic(`Dictado: micrófono concedido. pistas=${stream.getAudioTracks().length}; mime=${rec.mimeType || type || "automático"}`);
      chunks.current = [];
      rec.ondataavailable = (event) => { if (event.data.size) chunks.current.push(event.data); };
      rec.onerror = (event) => {
        const detail = "error" in event ? String((event as Event & { error?: { name?: string; message?: string } }).error?.name ?? (event as Event & { error?: { message?: string } }).error?.message ?? "error de grabación") : "error de grabación";
        recordClientVoiceDiagnostic(`Dictado: MediaRecorder notificó ${detail}.`, "error");
      };
      rec.onstop = () => {
        stream.getTracks().forEach((track) => track.stop());
        if (timer.current) clearInterval(timer.current);
        const blob = new Blob(chunks.current, { type: rec.mimeType || "audio/webm" });
        recordClientVoiceDiagnostic(`Dictado: grabación detenida. fragmentos=${chunks.current.length}; bytes=${blob.size}`);
        void send(blob);
      };
      rec.start(500);
      recordClientVoiceDiagnostic("Dictado: MediaRecorder inició la grabación.");
      recRef.current = rec;
      setSecs(0);
      timer.current = setInterval(() => setSecs((seconds) => {
        if (seconds + 1 >= 600) rec.state === "recording" && rec.stop();
        return seconds + 1;
      }), 1000);
      setState("rec");
    } catch (error) {
      recordClientVoiceDiagnostic(`Dictado: no se pudo iniciar el micrófono. ${error instanceof Error ? `${error.name}: ${error.message}` : String(error)}`, "error");
      toast.error("Necesito permiso del micrófono para escucharte. Actívalo en tu navegador.");
    }
  };

  const stop = () => recRef.current?.state === "recording" && recRef.current.stop();

  return (
    <button
      type="button"
      disabled={disabled || state === "busy"}
      onClick={state === "rec" ? stop : start}
      aria-label={state === "rec" ? "Detener y pasar a texto" : "Hablar por voz"}
      title={state === "rec" ? "Toca para terminar" : "Habla y lo escribo por ti"}
      className={cn(
        "inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-md px-2 text-muted-foreground transition hover:bg-accent hover:text-foreground disabled:opacity-50",
        state === "rec" && "bg-destructive/15 text-destructive hover:bg-destructive/20 hover:text-destructive",
      )}
    >
      {state === "busy" ? <Loader2 className="h-4 w-4 animate-spin" /> : <MicSpeedIcon className={cn("h-[18px] w-[18px]", state === "rec" && "animate-pulse")} />}
      {state === "rec" && <span className="font-mono text-xs tabular-nums">{fmt(secs)}</span>}
    </button>
  );
}
