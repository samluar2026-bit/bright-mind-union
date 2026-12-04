import { useEffect, useRef, useState } from "react";
import { Music2, Play, Square } from "lucide-react";
import { renderMusicAudio, type MusicSpec } from "@/lib/browser-music";

export function MusicCard({ spec }: { spec: MusicSpec }) {
  const [audioUrl, setAudioUrl] = useState("");
  const [error, setError] = useState("");
  const [playing, setPlaying] = useState(false);
  const audioRef = useRef<HTMLAudioElement>(null);

  useEffect(() => {
    let active = true;
    let objectUrl = "";
    setAudioUrl("");
    setError("");
    renderMusicAudio(spec)
      .then((blob) => {
        if (!active) return;
        objectUrl = URL.createObjectURL(blob);
        setAudioUrl(objectUrl);
      })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : "No se pudo preparar el audio.");
      });
    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [spec]);

  const play = async () => {
    const audio = audioRef.current;
    if (!audio) return;
    try {
      await audio.play();
      setPlaying(true);
      if (spec.lyrics && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
        const voice = new SpeechSynthesisUtterance(spec.lyrics);
        voice.lang = "es-PE";
        voice.rate = 0.92;
        voice.pitch = 1;
        window.speechSynthesis.speak(voice);
      }
    } catch {
      setError("El navegador no pudo iniciar la reproducción. Pulsa reproducir otra vez.");
    }
  };

  const stop = () => {
    audioRef.current?.pause();
    if (audioRef.current) audioRef.current.currentTime = 0;
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    setPlaying(false);
  };

  if (!audioUrl) {
    if (error) return <p className="mt-3 text-xs text-destructive">{error}</p>;
    return null;
  }

  return (
    <section className="mt-4 rounded-2xl border border-primary/20 bg-card/80 p-4 shadow-sm" aria-label={"Canción generada: " + spec.title}>
      <div className="flex items-center gap-3">
        <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
          <Music2 className="h-5 w-5" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">{spec.title}</p>
          <p className="truncate text-xs text-muted-foreground">{spec.style} · {spec.bpm} BPM</p>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <button type="button" onClick={play} disabled={playing} className="grid h-10 w-10 place-items-center rounded-full bg-primary text-primary-foreground hover:opacity-90 disabled:opacity-40" aria-label="Reproducir canción">
            <Play className="h-4 w-4 fill-current" />
          </button>
          <button type="button" onClick={stop} disabled={!playing} className="grid h-10 w-10 place-items-center rounded-full border text-muted-foreground hover:bg-accent disabled:opacity-40" aria-label="Detener canción">
            <Square className="h-4 w-4 fill-current" />
          </button>
        </div>
      </div>
      <audio ref={audioRef} src={audioUrl} preload="auto" className="hidden" onEnded={() => { setPlaying(false); if ("speechSynthesis" in window) window.speechSynthesis.cancel(); }} />
      {error && <p className="mt-2 text-xs text-destructive">{error}</p>}
      <details className="mt-3 border-t pt-3">
        <summary className="cursor-pointer text-xs font-medium text-muted-foreground">Ver letra</summary>
        <p className="mt-2 whitespace-pre-line text-sm leading-relaxed">{spec.lyrics}</p>
      </details>
      <p className="mt-2 text-[11px] text-muted-foreground">Instrumentos sintetizados por el navegador. La letra se reproduce con voz hablada, no cantada.</p>
    </section>
  );
}
