import { useEffect, useRef, useState } from "react";
import { Loader2, Mic, MicOff, PhoneOff } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { LogoMark } from "@/components/brand/Logo";
import { supabase } from "@/integrations/supabase/client";
import { streamAi, type AiRequest } from "@/lib/ai-client";
import { chooseSpanishVoice, spokenText } from "@/lib/browser-voice";
import { cn } from "@/lib/utils";

type State = "idle" | "listening" | "thinking" | "speaking" | "waiting";

function speakCallResponse(text: string, onEnd: () => void, onError: () => void) {
  const speech = window.speechSynthesis;
  if (!speech) { onError(); return; }
  let finished = false;
  const fail = () => { if (!finished) { finished = true; onError(); } };
  const done = () => { if (!finished) { finished = true; onEnd(); } };

  speech.cancel();
  speech.resume();

  const play = () => {
    if (finished) return;
    const chunks = spokenText(text).match(/[^.!?\\n]+[.!?]?/g) ?? [];
    if (!chunks.length) { done(); return; }
    let index = 0;
    const nextChunk = () => {
      if (finished) return;
      const chunk = chunks[index++];
      if (!chunk) { done(); return; }
      const utterance = new SpeechSynthesisUtterance(chunk);
      const voice = chooseSpanishVoice(speech.getVoices());
      if (voice) utterance.voice = voice;
      utterance.lang = voice?.lang ?? "es-PE";
      utterance.pitch = 1.10;
      utterance.rate = 1.08;
      utterance.onend = nextChunk;
      utterance.onerror = (event) => {
        if (event.error === "canceled" || event.error === "interrupted") return;
        fail();
      };
      speech.speak(utterance);
      // Android browsers can leave speech synthesis paused after microphone capture.
      speech.resume();
    };
    nextChunk();
  };

  if (speech.getVoices().length) {
    play();
  } else {
    let settled = false;
    const ready = () => {
      if (settled) return;
      settled = true;
      speech.removeEventListener("voiceschanged", ready);
      play();
    };
    speech.addEventListener("voiceschanged", ready);
    window.setTimeout(ready, 1200);
  }
}

/** A call owns its audio and cancellation lifecycle, separate from the text conversation. */
export function CallOverlay({ onClose }: { onClose: () => void }) {
  const [state, setState] = useState<State>("idle");
  const active = useRef(true);
  const muted = useRef(true);
  const recorder = useRef<MediaRecorder | null>(null);
  const media = useRef<MediaStream | null>(null);
  const audio = useRef<AudioContext | null>(null);
  const frame = useRef<number | null>(null);
  const abort = useRef(new AbortController());
  const history = useRef<NonNullable<AiRequest["messages"]>>([]);
  const restart = useRef<() => Promise<void>>(async () => {});

  const clearCapture = () => {
    if (frame.current !== null) window.clearInterval(frame.current);
    frame.current = null;
    media.current?.getTracks().forEach((track) => track.stop());
    media.current = null;
    void audio.current?.close();
    audio.current = null;
  };

  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
      muted.current = true;
      abort.current.abort();
      if (recorder.current?.state === "recording") recorder.current.stop();
      clearCapture();
      window.speechSynthesis?.cancel();
    };
  }, []);

  const resume = () => {
    if (!active.current) return;
    if (muted.current) setState("idle");
    else void restart.current();
  };

  const respond = async (blob: Blob) => {
    if (!active.current || muted.current) return;
    setState("thinking");
    try {
      let text = "";
      while (active.current && !abort.current.signal.aborted) {
        const { data } = await supabase.auth.getSession();
        if (!data.session) throw new Error("Inicia sesión para llamar.");
        const form = new FormData();
        form.append("audio", blob, "llamada.webm");
        form.append("language", "es");
        const response = await fetch("/api/transcribe", { method: "POST", headers: { Authorization: `Bearer ${data.session.access_token}` }, body: form, signal: abort.current.signal });
        if (response.status === 429 || response.status >= 500) {
          setState("waiting");
          await new Promise<void>((resolve) => {
            const timer = setTimeout(resolve, 10_000);
            abort.current.signal.addEventListener("abort", () => { clearTimeout(timer); resolve(); }, { once: true });
          });
          continue;
        }
        const result = await response.json() as { text?: string; message?: string };
        if (!response.ok) throw new Error(result.message ?? "No pude escuchar el audio.");
        text = result.text?.trim() ?? "";
        break;
      }
      if (!active.current) return;
      if (!text) { resume(); return; }
      setState("thinking");
      history.current.push({ role: "user", content: text });
      const answer = await streamAi({ mode: "chat", call: true, messages: history.current.slice(-20), language: "español", webSearch: false }, {
        onDelta: () => {},
        onStatus: (status) => { if (active.current) setState(status === "waiting" || status === "switching" ? "waiting" : "thinking"); },
      }, abort.current.signal);
      if (!active.current || abort.current.signal.aborted) return;
      history.current.push({ role: "assistant", content: answer.text });
      setState("speaking");
      speakCallResponse(answer.text, resume, () => {
        if (!active.current) return;
        muted.current = true;
        setState("idle");
        toast.error("No se pudo reproducir la voz del navegador.");
      });
    } catch (error) {
      if (!active.current || abort.current.signal.aborted) return;
      muted.current = true;
      setState("idle");
      toast.error(error instanceof Error ? error.message : "No se pudo completar la llamada.");
    }
  };

  const start = async () => {
    if (!active.current || muted.current) return;
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined" || !window.speechSynthesis) {
      muted.current = true;
      toast.error("Este navegador no permite llamadas con voz.");
      setState("idle");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      if (!active.current || muted.current) { stream.getTracks().forEach((track) => track.stop()); return; }
      media.current = stream;
      const context = new AudioContext();
      audio.current = context;
      await context.resume();
      const analyser = context.createAnalyser();
      analyser.fftSize = 1024;
      context.createMediaStreamSource(stream).connect(analyser);
      const mimeType = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4"].find((type) => MediaRecorder.isTypeSupported(type));
      const rec = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
      recorder.current = rec;
      const chunks: Blob[] = [];
      rec.ondataavailable = (event) => { if (event.data.size) chunks.push(event.data); };
      rec.onstop = () => {
        clearCapture();
        if (active.current && !muted.current) void respond(new Blob(chunks, { type: rec.mimeType }));
      };
      rec.start(250);
      setState("listening");
      const samples = new Uint8Array(analyser.fftSize);
      const began = Date.now();
      let heard = false;
      let lastSound = began;
      const check = () => {
        if (!active.current || muted.current || rec.state !== "recording") return;
        analyser.getByteTimeDomainData(samples);
        const rms = Math.sqrt(samples.reduce((sum, n) => sum + ((n - 128) / 128) ** 2, 0) / samples.length);
        if (rms > 0.025) { heard = true; lastSound = Date.now(); }
        if ((heard && Date.now() - lastSound > 1400) || Date.now() - began > 60_000) {
          if (frame.current !== null) window.clearInterval(frame.current);
          frame.current = null;
          rec.stop();
        }
      };
      // A timer keeps listening even when the browser pauses animation frames.
      frame.current = window.setInterval(check, 100);
    } catch {
      clearCapture();
      muted.current = true;
      if (active.current) setState("idle");
      toast.error("Activa el permiso del micrófono para hablar.");
    }
  };
  restart.current = start;

  const toggle = () => {
    if (state === "listening") {
      muted.current = true;
      recorder.current?.stop();
      clearCapture();
      setState("idle");
    } else if (state === "idle") {
      window.speechSynthesis?.cancel();
      window.speechSynthesis?.resume();
      muted.current = false;
      void start();
    }
  };
  const labels: Record<State, string> = { idle: "Micrófono apagado", listening: "Te escucho…", thinking: "Preparando la respuesta…", speaking: "Bright está hablando…", waiting: "Conectando…" };
  return (
    <div role="dialog" aria-modal="true" aria-label="Llamada con Bright" className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-background px-6">
      <p className="absolute top-8 font-display text-lg font-semibold">Bright 1.0</p>
      <div className={cn("grid h-44 w-44 place-items-center rounded-full border border-primary/25 bg-primary/10 shadow-glow", state === "speaking" && "motion-safe:animate-pulse")}>
        <LogoMark className="h-28 w-28" animated={state === "speaking"} />
      </div>
      <p role="status" className="mt-8 h-6 text-center text-sm text-muted-foreground">{labels[state]}</p>
      <div className="mt-10 flex gap-6">
        <Button variant={state === "listening" ? "brand" : "secondary"} size="icon" className="h-14 w-14 rounded-full" onClick={toggle} disabled={state !== "idle" && state !== "listening"} aria-label={state === "listening" ? "Silenciar micrófono" : "Encender micrófono"} title={state === "listening" ? "Silenciar micrófono" : "Encender micrófono"}>
          {state === "thinking" || state === "waiting" ? <Loader2 className="animate-spin" /> : state === "listening" ? <Mic /> : <MicOff />}
        </Button>
        <Button variant="destructive" size="icon" className="h-14 w-14 rounded-full" onClick={onClose} aria-label="Terminar llamada" title="Terminar llamada"><PhoneOff /></Button>
      </div>
    </div>
  );
}