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
    try {
      const { data } = await supabase.auth.getSession();
      const fd = new FormData();
      const ext = blob.type.includes("mp4") ? "mp4" : blob.type.includes("ogg") ? "ogg" : "webm";
      fd.append("audio", new File([blob], `voz.${ext}`, { type: blob.type || "audio/webm" }));
      if (language && language !== "auto") fd.append("language", language.slice(0, 2).toLowerCase());
      const res = await fetch("/api/transcribe", { method: "POST", headers: { Authorization: `Bearer ${data.session?.access_token ?? ""}` }, body: fd });
      const json = (await res.json().catch(() => ({}))) as { text?: string; message?: string };
      if (!res.ok) throw new Error(json.message ?? "No se pudo pasar tu voz a texto.");
      if (json.text) onText(json.text);
      else toast.message("No se escuchó nada. Habla un poquito más cerca del micro.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "No se pudo pasar tu voz a texto.");
    }
    setState("idle");
  };

  const start = async () => {
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      recordClientVoiceDiagnostic("Dictado no disponible: falta getUserMedia o MediaRecorder.", "error");\n      toast.error("Tu navegador no permite grabar voz.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      const type = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg"].find((t) => MediaRecorder.isTypeSupported(t));
      const rec = new MediaRecorder(stream, type ? { mimeType: type } : undefined);\n      recordClientVoiceDiagnostic(`Dictado: micrófono concedido. pistas=${stream.getAudioTracks().length}; mime=${rec.mimeType || type || "automático"}`);
      chunks.current = [];
      rec.ondataavailable = (e) => { if (e.data.size) chunks.current.push(e.data); };\n      rec.onerror = (event) => {\n        const detail = "error" in event ? String((event as Event & { error?: { name?: string; message?: string } }).error?.name ?? (event as Event & { error?: { message?: string } }).error?.message ?? "error de grabación") : "error de grabación";\n        recordClientVoiceDiagnostic(`Dictado: MediaRecorder notificó ${detail}.`, "error");\n      };
      rec.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        if (timer.current) clearInterval(timer.current);
        const blob = new Blob(chunks.current, { type: rec.mimeType || "audio/webm" });\n        recordClientVoiceDiagnostic(`Dictado: grabación detenida. fragmentos=${chunks.current.length}; bytes=${blob.size}`);\n        void send(blob);
      };
      rec.start(500);\n      recordClientVoiceDiagnostic("Dictado: MediaRecorder inició la grabación.");
      recRef.current = rec;
      setSecs(0);
      timer.current = setInterval(() => setSecs((s) => {
        if (s + 1 >= 600) rec.state === "recording" && rec.stop();
        return s + 1;
      }), 1000);
      setState("rec");
    } catch {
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
