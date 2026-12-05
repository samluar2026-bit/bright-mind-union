import { useEffect, useRef, useState } from "react";
import { Coins, Loader2, Mic, MicOff, PhoneOff } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { LogoMark } from "@/components/brand/Logo";
import { supabase } from "@/integrations/supabase/client";
import { streamAi, type AiRequest } from "@/lib/ai-client";
import { cn } from "@/lib/utils";
import { archiveVoice } from "@/lib/voice-archive";
import { recordClientVoiceDiagnostic } from "@/lib/client-error-logs";

type State = "idle" | "listening" | "thinking" | "speaking" | "waiting" | "exhausted";
const CALL_VOICE_CREDITS = 5;

async function loadBrowserVoices(): Promise<SpeechSynthesisVoice[]> {
  const synthesis = window.speechSynthesis;
  const current = synthesis.getVoices();
  if (current.length) return current;

  // Android may populate its installed voices asynchronously after the page loads.
  return new Promise((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timeout);
      synthesis.removeEventListener("voiceschanged", handleVoicesChanged);
      resolve(synthesis.getVoices());
    };
    const handleVoicesChanged = () => {
      // Some Android engines dispatch an empty list first, then populate it later.
      if (synthesis.getVoices().length > 0) finish();
    };
    const timeout = window.setTimeout(finish, 5000);
    synthesis.addEventListener("voiceschanged", handleVoicesChanged);
    if (synthesis.getVoices().length > 0) finish();
  });
}

function speakWithBrowser(text: string, signal: AbortSignal): Promise<void> {
  if (!("speechSynthesis" in window) || typeof SpeechSynthesisUtterance === "undefined") {
    recordClientVoiceDiagnostic("API de voz no disponible en este navegador.");
    return Promise.reject(new Error("Este navegador no tiene voz de lectura disponible."));
  }

  const synthesis = window.speechSynthesis;
  recordClientVoiceDiagnostic(`Llamada: comienza speakWithBrowser. caracteres=${text.length}; speaking=${synthesis.speaking}; pending=${synthesis.pending}; paused=${synthesis.paused}; signalAborted=${signal.aborted}; userActivation=${navigator.userActivation?.isActive ?? "no disponible"}`);
  synthesis.cancel();

  return new Promise((resolve, reject) => {
    let finished = false;
    let started = false;
    let startTimeout: number | null = null;
    const cleanup = () => {
      signal.removeEventListener("abort", cancel);
      if (startTimeout !== null) window.clearTimeout(startTimeout);
    };
    const finish = (error?: Error) => {
      if (finished) return;
      finished = true;
      cleanup();
      if (error) reject(error);
      else resolve();
    };
    const cancel = () => {
      synthesis.cancel();
      recordClientVoiceDiagnostic("Reproducción cancelada por cierre o interrupción de la llamada.");
      finish();
    };

    signal.addEventListener("abort", cancel, { once: true });
    if (signal.aborted) { cancel(); return; }

    void loadBrowserVoices().then((voices) => {
      if (finished || signal.aborted) return;
      const utterance = new SpeechSynthesisUtterance(text);
      (window as unknown as { __brightUtterance?: SpeechSynthesisUtterance }).__brightUtterance = utterance;
      utterance.lang = "es-PE";
      utterance.rate = 1;
      utterance.pitch = 1;

      const spanishVoice = voices.find((voice) => voice.lang.toLowerCase() === "es-pe")
        ?? voices.find((voice) => voice.lang.toLowerCase().startsWith("es"));
      if (spanishVoice) utterance.voice = spanishVoice;

      const spanishCount = voices.filter((voice) => /^es(?:-|$)/i.test(voice.lang)).length;
      const languageSummary = [...new Set(voices.map((voice) => voice.lang).filter(Boolean))].slice(0, 12).join(",") || "ninguno";
      recordClientVoiceDiagnostic(
        `Solicitud de voz enviada. vocesDisponibles=${voices.length}; vocesEspañol=${spanishCount}; idiomas=${languageSummary}; vozElegida=${spanishVoice?.lang ?? "automática (es-PE)"}; speaking=${synthesis.speaking}; pending=${synthesis.pending}; paused=${synthesis.paused}`,
        spanishCount ? "info" : "warning"
      );

      utterance.onstart = () => {
        started = true;
        if (startTimeout !== null) window.clearTimeout(startTimeout);
        startTimeout = null;
        recordClientVoiceDiagnostic("Evento onstart recibido: el navegador confirmó el inicio de la voz.");
      };
      utterance.onend = () => {
        recordClientVoiceDiagnostic(`Evento onend recibido. inicioConfirmado=${started}; speaking=${synthesis.speaking}; pending=${synthesis.pending}; paused=${synthesis.paused}`);
        finish();
      };
      utterance.onerror = (event) => {
        recordClientVoiceDiagnostic(`Evento onerror: error=${event.error}; inicioConfirmado=${started}; speaking=${synthesis.speaking}; pending=${synthesis.pending}; paused=${synthesis.paused}`);
        if (event.error === "canceled" || event.error === "interrupted") finish();
        else finish(new Error(`El navegador no pudo reproducir la voz (${event.error}). Comprueba el motor de texto a voz y el volumen multimedia de Android.`));
      };

      try {
        recordClientVoiceDiagnostic(`Llamada: antes de synthesis.speak(). speaking=${synthesis.speaking}; pending=${synthesis.pending}; paused=${synthesis.paused}; userActivation=${navigator.userActivation?.isActive ?? "no disponible"}`);
        if (synthesis.speaking || synthesis.pending) synthesis.cancel();
        synthesis.speak(utterance);
        recordClientVoiceDiagnostic(`Llamada: synthesis.speak() ejecutado. speaking=${synthesis.speaking}; pending=${synthesis.pending}; paused=${synthesis.paused}`);
        synthesis.resume();
        startTimeout = window.setTimeout(() => {
          if (finished || started) return;
          if (synthesis.speaking) { started = true; return; }
          const diagnostic = `No llegó onstart en 10 segundos. speaking=${synthesis.speaking}; pending=${synthesis.pending}; paused=${synthesis.paused}; vocesDisponibles=${voices.length}; vozElegida=${spanishVoice?.lang ?? "automática"}`;
          recordClientVoiceDiagnostic(diagnostic);
          synthesis.cancel();
          finish();
        }, 10_000);
        window.setTimeout(() => {
          if (!finished && !signal.aborted) {
            synthesis.resume();
            recordClientVoiceDiagnostic(`Se solicitó reanudar la voz a los 250 ms. speaking=${synthesis.speaking}; pending=${synthesis.pending}; paused=${synthesis.paused}`);
          }
        }, 250);
      } catch (error) {
        recordClientVoiceDiagnostic(`Excepción al ejecutar speak(): ${error instanceof Error ? error.message : String(error)}`);
        finish(new Error("No se pudo iniciar la voz del navegador."));
      }
    }).catch((error) => {
      recordClientVoiceDiagnostic(`Fallo al cargar voces: ${error instanceof Error ? error.message : String(error)}`);
      finish(new Error("No se pudieron cargar las voces instaladas en Android."));
    });
  });
}

/** A call owns its audio and cancellation lifecycle, separate from the text conversation. */
export function CallOverlay({ onClose }: { onClose: () => void }) {
  const [state, setState] = useState<State>("idle");
  const [errorMessage, setErrorMessage] = useState("");
  const [credits, setCredits] = useState(CALL_VOICE_CREDITS);
  const remainingCredits = useRef(CALL_VOICE_CREDITS);
  const active = useRef(true);
  const muted = useRef(true);
  const recorder = useRef<MediaRecorder | null>(null);
  const media = useRef<MediaStream | null>(null);
  const audio = useRef<AudioContext | null>(null);
  const playbackContext = useRef<AudioContext | null>(null);
  const playbackSource = useRef<AudioBufferSourceNode | null>(null);
  const frame = useRef<number | null>(null);
  const abort = useRef(new AbortController());
  const history = useRef<NonNullable<AiRequest["messages"]>>([]);
  const restart = useRef<() => Promise<void>>(async () => {});
  const voiceConversationId = useRef<string | null>(null);
  const voiceAccessToken = useRef<string | null>(null);

  const stopPlayback = () => {
    window.speechSynthesis?.cancel();
    const source = playbackSource.current;
    playbackSource.current = null;
    if (source) {
      source.onended = null;
      try { source.stop(); } catch { /* already stopped */ }
      source.disconnect();
    }
  };

  const endSilently = () => {
    if (!active.current) return;
    active.current = false;
    muted.current = true;
    abort.current.abort();
    if (recorder.current?.state === "recording") recorder.current.stop();
    clearCapture();
    stopPlayback();
    const conversationId = voiceConversationId.current;
    const accessToken = voiceAccessToken.current;
    if (conversationId && accessToken) {
      void archiveVoice(accessToken, { action: "end", conversationId }).catch((error) => {
        console.error("voice archive close failed", error);
        toast.error("No se pudo cerrar el historial de voz.");
      });
    }
    onClose();
  };

  const showCallError = (message: string) => {
    recordClientVoiceDiagnostic(`Llamada: error en el flujo. ${message}`, "error");
    if (!active.current) return;
    muted.current = true;
    abort.current.abort();
    abort.current = new AbortController();
    if (recorder.current?.state === "recording") recorder.current.stop();
    clearCapture();
    stopPlayback();
    setErrorMessage(message);
    setState("idle");
    toast.error(message);
  };

  const responseError = async (response: Response, stage: string) => {
    let detail = "";
    try {
      const payload = await response.clone().json() as { message?: string; error?: string };
      detail = payload.message?.trim() || payload.error?.trim() || "";
    } catch { /* response may not be JSON */ }
    return `${stage}: HTTP ${response.status}${detail ? ` · ${detail.slice(0, 180)}` : ""}`;
  };

  const playGeneratedAudio = async (blob: Blob) => {
    const context = playbackContext.current;
    if (!context) { recordClientVoiceDiagnostic("Llamada: no existe AudioContext para reproducir audio.", "error"); throw new Error("Audio playback is unavailable."); }
    recordClientVoiceDiagnostic(`Llamada: preparando audio. bytes=${blob.size}; tipo=${blob.type || "desconocido"}; estadoAudio=${context.state}`);
    await context.resume();
    const buffer = await context.decodeAudioData(await blob.arrayBuffer());
    recordClientVoiceDiagnostic(`Llamada: audio decodificado. duración=${buffer.duration.toFixed(2)}s; canales=${buffer.numberOfChannels}; sampleRate=${buffer.sampleRate}`);
    if (!active.current || abort.current.signal.aborted) return;
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.connect(context.destination);
    playbackSource.current = source;
    await new Promise<void>((resolve, reject) => {
      source.onended = () => {
        if (playbackSource.current === source) playbackSource.current = null;
        resolve();
      };
      try { source.start(0); recordClientVoiceDiagnostic("Llamada: reproducción de AudioBuffer iniciada."); } catch (error) { recordClientVoiceDiagnostic(`Llamada: no se pudo iniciar AudioBuffer. ${error instanceof Error ? error.message : String(error)}`, "error"); reject(error); }
    });
  };

  const clearCapture = () => {
    if (frame.current !== null) window.clearInterval(frame.current);
    frame.current = null;
    const tracks = media.current?.getTracks() ?? [];
    recordClientVoiceDiagnostic(`Llamada: clearCapture. pistas=${tracks.length}; estadosPistas=${tracks.map((track) => track.readyState).join(",") || "ninguna"}; AudioContext=${audio.current?.state ?? "ninguno"}; grabadora=${recorder.current?.state ?? "ninguna"}`);
    tracks.forEach((track) => track.stop());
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
      stopPlayback();
      window.speechSynthesis?.cancel();
    };
  }, []);

  const resume = () => {
    if (!active.current) return;
    if (muted.current) setState("idle");
    else if (remainingCredits.current <= 0) {
      muted.current = true;
      clearCapture();
      setState("exhausted");
    } else void restart.current();
  };

  const respond = async (blob: Blob) => {
    if (!active.current || muted.current) return;
    recordClientVoiceDiagnostic(`Llamada: respond() iniciado. bytesAudio=${blob.size}; tipo=${blob.type || "desconocido"}; speechSynthesis=${"speechSynthesis" in window}; AudioContextCaptura=${audio.current?.state ?? "cerrado"}`);
    setErrorMessage("");
    setState("thinking");
    let stage = "Autenticación";
    const requestTimeout = window.setTimeout(() => showCallError(`Tiempo agotado durante: ${stage}. Revisa la conexión e inténtalo otra vez.`), 60_000);
    try {
      const { data } = await supabase.auth.getSession();
      if (!data.session) { showCallError("Autenticación: no hay una sesión activa. Vuelve a iniciar sesión."); return; }
      voiceAccessToken.current = data.session.access_token;
      const form = new FormData();
      form.append("audio", blob, "llamada.webm");
      form.append("language", "es");
      stage = "Transcripción (/api/transcribe)";
      const response = await fetch("/api/transcribe", {
        method: "POST",
        headers: { Authorization: `Bearer ${data.session.access_token}` },
        body: form,
        signal: abort.current.signal,
      });
      if (!response.ok) { showCallError(await responseError(response, stage)); return; }
      const result = await response.json() as { text?: string };
      const text = result.text?.trim() ?? "";
      recordClientVoiceDiagnostic(`Llamada: transcripción recibida. caracteres=${text.length}; bytesAudio=${blob.size}`);
      if (!active.current || abort.current.signal.aborted) return;
      if (!text) { showCallError("Transcripción: el servidor recibió el audio, pero no detectó palabras. Mantén pulsado el micrófono y habla más cerca."); return; }

      try {
        if (!voiceConversationId.current) {
          const created = await archiveVoice(data.session.access_token, { action: "start" });
          if (!("conversationId" in created)) throw new Error("No se recibió el identificador de llamada.");
          voiceConversationId.current = created.conversationId;
        }
        const conversationId = voiceConversationId.current;
        if (!conversationId) throw new Error("No se recibió el identificador de llamada.");
        await archiveVoice(data.session.access_token, { action: "message", conversationId, role: "user", content: text });
      } catch (archiveError) {
        console.error("voice archive user message failed", archiveError);
        toast.error("No se pudo guardar este mensaje en el historial de voz.");
      }

      stage = "Respuesta de IA (/api/ai)";
      recordClientVoiceDiagnostic(`Llamada: enviando transcripción a IA. caracteresUsuario=${text.length}; historialMensajes=${history.current.length + 1}`);
      setState("thinking");
      history.current.push({ role: "user", content: text });
      const answer = await streamAi({ mode: "chat", call: true, messages: history.current.slice(-20), language: "español", webSearch: false }, {
        onDelta: () => {},
        onStatus: (status) => {
          if (!active.current) return;
          if (status === "waiting") { showCallError("Respuesta de IA: el proveedor no pudo completar la respuesta."); return; }
          setState("thinking");
        },
      }, abort.current.signal);
      if (!active.current || abort.current.signal.aborted) return;
      recordClientVoiceDiagnostic(`Llamada: respuesta IA recibida. caracteres=${answer.text.length}; speechSynthesisSpeaking=${window.speechSynthesis?.speaking ?? false}; pending=${window.speechSynthesis?.pending ?? false}; paused=${window.speechSynthesis?.paused ?? false}`);
      if (!answer.text.trim()) { showCallError("Respuesta de IA: llegó una respuesta vacía."); return; }
      try {
        if (voiceConversationId.current) {
          await archiveVoice(data.session.access_token, { action: "message", conversationId: voiceConversationId.current, role: "assistant", content: answer.text });
        }
      } catch (archiveError) {
        console.error("voice archive assistant message failed", archiveError);
        toast.error("No se pudo guardar la respuesta en el historial de voz.");
      }
      if (remainingCredits.current <= 0) { resume(); return; }

      stage = "Lectura de voz del navegador";
      if (!active.current || abort.current.signal.aborted) return;

      recordClientVoiceDiagnostic(`Llamada: cambiando a speaking. active=${active.current}; muted=${muted.current}; signalAborted=${abort.current.signal.aborted}; synthesisDisponible=${"speechSynthesis" in window}`);
      setState("speaking");
      await speakWithBrowser(answer.text, abort.current.signal);
      recordClientVoiceDiagnostic("Llamada: speakWithBrowser terminó sin error.");
      if (!active.current || abort.current.signal.aborted) return;
      history.current.push({ role: "assistant", content: answer.text });
      const nextCredits = Math.max(0, remainingCredits.current - 1);
      remainingCredits.current = nextCredits;
      setCredits(nextCredits);
      if (active.current && !abort.current.signal.aborted) resume();
    } catch (error) {
      if (!active.current || abort.current.signal.aborted) return;
      const detail = error instanceof Error ? error.message : "Error desconocido";
      showCallError(`${stage}: ${detail.slice(0, 200)}`);
    } finally {
      window.clearTimeout(requestTimeout);
    }
  };

  const start = async () => {
    if (!active.current || muted.current) return;
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined" || typeof AudioContext === "undefined") {
      muted.current = true;
      const reason = "Este navegador no permite llamadas con voz.";
      recordClientVoiceDiagnostic(`Llamada no disponible: getUserMedia=${Boolean(navigator.mediaDevices?.getUserMedia)}; MediaRecorder=${typeof MediaRecorder !== "undefined"}; AudioContext=${typeof AudioContext !== "undefined"}`, "error");
      setErrorMessage(reason);
      toast.error(reason);
      setState("idle");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      recordClientVoiceDiagnostic(`Llamada: micrófono concedido. pistasAudio=${stream.getAudioTracks().length}; estado=${stream.getAudioTracks()[0]?.readyState ?? "sin pista"}`);
      if (!active.current || muted.current) { stream.getTracks().forEach((track) => track.stop()); return; }
      media.current = stream;
      const context = new AudioContext();
      audio.current = context;
      await context.resume();
      recordClientVoiceDiagnostic(`Llamada: AudioContext creado. estado=${context.state}; sampleRate=${context.sampleRate}`);
      const analyser = context.createAnalyser();
      analyser.fftSize = 1024;
      context.createMediaStreamSource(stream).connect(analyser);
      const mimeType = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4"].find((type) => MediaRecorder.isTypeSupported(type));
      const rec = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
      recorder.current = rec;
      const chunks: Blob[] = [];
      rec.ondataavailable = (event) => { if (event.data.size) chunks.push(event.data); };
      rec.onerror = (event) => {
        const detail = "error" in event ? String((event as Event & { error?: { name?: string; message?: string } }).error?.name ?? (event as Event & { error?: { message?: string } }).error?.message ?? "error de grabación") : "error de grabación";
        recordClientVoiceDiagnostic(`Llamada: MediaRecorder notificó ${detail}.`, "error");
      };
      rec.onstop = () => {
        recordClientVoiceDiagnostic(`Llamada: evento MediaRecorder.onstop. estado=${rec.state}; fragmentos=${chunks.length}`);
        clearCapture();
        if (active.current && !muted.current) {
          const recording = new Blob(chunks, { type: rec.mimeType || "audio/webm" });
          recordClientVoiceDiagnostic(`Llamada: grabación terminada. fragmentos=${chunks.length}; bytes=${recording.size}; mime=${recording.type || "desconocido"}`);
          if (recording.size >= 200) {
            recordClientVoiceDiagnostic("Llamada: se inicia respond() después de finalizar la captura.");
            void respond(recording);
          }
          else { recordClientVoiceDiagnostic("Llamada: grabación demasiado pequeña para transcribir.", "warning"); resume(); }
        }
      };
      rec.start(250);
      recordClientVoiceDiagnostic(`Llamada: grabadora iniciada. mime=${rec.mimeType || mimeType || "automático"}; estado=${rec.state}`);
      setState("listening");
      const samples = new Uint8Array(analyser.fftSize);
      const began = Date.now();
      let heard = false;
      let lastSound = began;
      let noiseFloor = 0.006;
      let speechFrames = 0;
      const check = () => {
        if (!active.current || muted.current || rec.state !== "recording") return;
        analyser.getByteTimeDomainData(samples);
        const rms = Math.sqrt(samples.reduce((sum, n) => sum + ((n - 128) / 128) ** 2, 0) / samples.length);
        const now = Date.now();
        // Track the ambient floor slowly. Once speech is detected, freeze the floor so
        // background noise cannot continually reset the silence timer.
        const threshold = Math.max(0.012, Math.min(0.06, noiseFloor * 2.6));
        if (!heard) {
          noiseFloor = noiseFloor * 0.92 + Math.min(rms, 0.04) * 0.08;
          speechFrames = rms > threshold ? speechFrames + 1 : 0;
          if (speechFrames >= 3) {
            heard = true;
            lastSound = now;
          }
        } else if (rms > threshold * 0.72) {
          lastSound = now;
        }
        if ((heard && now - lastSound > 1200) || now - began > 30_000) {
          if (frame.current !== null) window.clearInterval(frame.current);
          frame.current = null;
          if (rec.state === "recording") rec.stop();
        }
      };
      // A timer keeps listening even when the browser pauses animation frames.
      frame.current = window.setInterval(check, 100);
    } catch (error) {
      recordClientVoiceDiagnostic(`Llamada: fallo al preparar micrófono o grabadora. ${error instanceof Error ? `${error.name}: ${error.message}` : String(error)}`, "error");
      clearCapture();
      muted.current = true;
      if (active.current) setState("idle");
      const reason = "Activa el permiso del micrófono para hablar.";
      setErrorMessage(reason);
      toast.error(reason);
    }
  };
  restart.current = start;

  const toggle = () => {
    if (state === "listening") {
      // In call mode, pressing the mic button means "I finished speaking":
      // stop the recording and send it for transcription, not discard it.
      if (frame.current !== null) window.clearInterval(frame.current);
      frame.current = null;
      if (recorder.current?.state === "recording") recorder.current.stop();
      setState("thinking");
    } else if (state === "idle" && remainingCredits.current > 0) {
      muted.current = false;
      void start();
    }
  };
  const labels: Record<State, string> = { idle: "Micrófono apagado", listening: "Te escucho…", thinking: "Preparando la respuesta…", speaking: "Bright está hablando…", waiting: "Conectando…", exhausted: "Créditos de voz agotados" };
  return (
    <div role="dialog" aria-modal="true" aria-label="Llamada con Bright" className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-background px-6">
      <p className="absolute top-8 font-display text-lg font-semibold">Bright 1.0</p>
      <div className="absolute right-5 top-5 z-10 w-36 rounded-xl border bg-background/90 p-3 shadow-sm">
        <div className="mb-2 flex items-center justify-between text-xs font-medium">
          <span className="flex items-center gap-1.5"><Coins className="h-3.5 w-3.5 text-primary" /> Créditos</span>
          <span className="tabular-nums">{credits}/{CALL_VOICE_CREDITS}</span>
        </div>
        <div className="h-1.5 overflow-hidden rounded-full bg-muted">
          <div className="h-full rounded-full bg-primary transition-all duration-300" style={{ width: `${(credits / CALL_VOICE_CREDITS) * 100}%` }} />
        </div>
      </div>
      {errorMessage && <div role="alert" className="absolute top-16 z-10 mx-4 max-w-xl rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-2 text-center text-sm text-destructive">{errorMessage}</div>}
      <div className={cn("grid h-44 w-44 place-items-center rounded-full border border-primary/25 bg-primary/10 shadow-glow", state === "speaking" && "motion-safe:animate-pulse")}>
        <LogoMark className="h-28 w-28" animated={state === "speaking"} />
      </div>
      <p role="status" className="mt-8 h-6 text-center text-sm text-muted-foreground">{labels[state]}</p>
      <div className="mt-10 flex gap-6">
        <Button variant={state === "listening" ? "brand" : "secondary"} size="icon" className="h-14 w-14 rounded-full" onClick={toggle} disabled={(state !== "idle" && state !== "listening") || credits === 0} aria-label={state === "listening" ? "Terminar de hablar y enviar audio" : "Encender micrófono"} title={state === "listening" ? "Terminar de hablar y enviar audio" : "Encender micrófono"}>
          {state === "thinking" || state === "waiting" ? <Loader2 className="animate-spin" /> : state === "listening" ? <Mic /> : <MicOff />}
        </Button>
        <Button variant="destructive" size="icon" className="h-14 w-14 rounded-full" onClick={endSilently} aria-label="Terminar llamada" title="Terminar llamada"><PhoneOff /></Button>
      </div>
    </div>
  );
}