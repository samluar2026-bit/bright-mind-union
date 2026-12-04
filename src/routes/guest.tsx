import { useEffect, useRef, useState, type FormEvent } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { ArrowLeft, LogIn, Send, Square, Trash2, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { LogoMark } from "@/components/brand/Logo";
import { Markdown } from "@/components/common/Markdown";
import { sendGuestMessage } from "@/lib/guest.functions";
import type { GuestMessage } from "@/lib/guest-chat";

export const Route = createFileRoute("/guest")({
  head: () => ({ meta: [
    { title: "Chat de invitado — POWERFUL AI" },
    { name: "description", content: "Conversa con Bright 1.0 sin crear una cuenta, en una sesión temporal de invitado." },
    { property: "og:title", content: "Chat de invitado — POWERFUL AI" },
    { property: "og:description", content: "Prueba el chat de POWERFUL AI sin iniciar sesión." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: GuestChat,
});

function GuestChat() {
  const sendToBright = useServerFn(sendGuestMessage);
  const [messages, setMessages] = useState<GuestMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const controller = useRef<AbortController | null>(null);
  const bottom = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);

  useEffect(() => () => { controller.current?.abort(); }, []);
  useEffect(() => { bottom.current?.scrollIntoView({ block: "end" }); }, [messages, busy]);

  const stop = () => {
    controller.current?.abort();
    controller.current = null;
    setBusy(false);
    input.current?.focus();
  };

  const respond = async (history: GuestMessage[]) => {
    if (controller.current) return;
    const current = new AbortController();
    controller.current = current;
    setBusy(true);
    setError("");
    try {
      while (!current.signal.aborted) {
        const result = await sendToBright({ data: { messages: history.slice(-40) }, signal: current.signal });
        if (current.signal.aborted) return;
        if (result.state === "done") {
          setMessages([...history, { role: "assistant", content: result.text }]);
          return;
        }
        if (result.state === "error") { setError(result.text); return; }
        await new Promise<void>((resolve) => {
          const finish = () => { clearTimeout(timer); current.signal.removeEventListener("abort", finish); resolve(); };
          const timer = setTimeout(finish, 10_000);
          current.signal.addEventListener("abort", finish, { once: true });
        });
      }
    } catch {
      if (!current.signal.aborted) setError("No se pudo conectar con Bright. Vuelve a intentarlo.");
    } finally {
      if (controller.current === current) {
        controller.current = null;
        setBusy(false);
        input.current?.focus();
      }
    }
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const content = draft.trim();
    if (!content || busy) return;
    const history = [...messages, { role: "user" as const, content }];
    setMessages(history);
    setDraft("");
    void respond(history);
  };

  return (
    <div className="fixed inset-0 z-40 flex h-dvh flex-col bg-background text-foreground">
      <header className="flex shrink-0 items-center gap-3 border-b border-border px-3 py-3 sm:px-6">
        <Button asChild variant="ghost" size="icon" title="Volver al inicio de sesión" aria-label="Volver al inicio de sesión"><Link to="/auth"><ArrowLeft /></Link></Button>
        <LogoMark className="h-9 w-9 shrink-0" />
        <div className="min-w-0 flex-1"><h1 className="text-sm font-semibold sm:text-base">POWERFUL AI</h1><span className="flex items-center gap-1 text-xs text-muted-foreground"><UserRound className="h-3 w-3" /> Invitado</span></div>
        <Button variant="ghost" size="icon" aria-label="Nueva conversación" title="Nueva conversación" disabled={busy || !messages.length} onClick={() => { setMessages([]); setError(""); input.current?.focus(); }}><Trash2 /></Button>
        <Button asChild variant="outline" size="sm"><Link to="/auth"><LogIn /> <span>Iniciar sesión</span></Link></Button>
      </header>
      <p className="shrink-0 border-b border-border bg-muted/30 px-4 py-2 text-center text-xs text-muted-foreground">Sesión temporal · Tus conversaciones no se guardan al salir.</p>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto flex min-h-full w-full max-w-3xl flex-col px-4 py-8 sm:px-6">
          {!messages.length && <div className="flex flex-1 flex-col items-center justify-center gap-4 py-12 text-center"><LogoMark className="h-20 w-20" /><h2 className="font-display text-2xl font-semibold">Bright 1.0</h2><p className="text-muted-foreground">¿Qué tienes en mente, pe?</p></div>}
          <div className="space-y-7">
            {messages.map((message, index) => message.role === "user" ? (
              <div key={index} className="flex justify-end"><p className="max-w-[88%] whitespace-pre-wrap break-words rounded-lg bg-primary/10 px-4 py-3 text-[17px] leading-relaxed">{message.content}</p></div>
            ) : (
              <article key={index} className="min-w-0 break-words"><div className="mb-3 flex items-center gap-2 text-sm font-semibold"><LogoMark className="h-6 w-6" /> Bright 1.0</div><Markdown>{message.content}</Markdown></article>
            ))}
            {busy && <div role="status" className="flex items-center gap-3 text-sm text-muted-foreground"><LogoMark className="h-7 w-7 motion-safe:animate-pulse" /> Preparando la respuesta…</div>}
            {error && <div role="alert" className="text-sm text-destructive"><p>{error}</p><Button variant="outline" className="mt-3" onClick={() => void respond(messages)}>Reintentar</Button></div>}
          </div>
          <div ref={bottom} />
        </div>
      </div>
      <form onSubmit={submit} className="mx-auto w-full max-w-3xl shrink-0 px-4 pb-5 pt-3 sm:px-6">
        <div className="flex items-end gap-2 rounded-lg border border-border bg-card p-2">
          <Textarea ref={input} aria-label="Mensaje para Bright" placeholder="Escribe un mensaje…" value={draft} onChange={(event) => setDraft(event.target.value)} rows={2} disabled={busy} className="max-h-40 min-h-12 resize-none border-0 bg-transparent shadow-none focus-visible:ring-0" onKeyDown={(event) => { if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); event.currentTarget.form?.requestSubmit(); } }} />
          {busy ? <Button type="button" variant="outline" size="icon" aria-label="Detener respuesta" title="Detener respuesta" onClick={stop}><Square /></Button> : <Button type="submit" variant="brand" size="icon" aria-label="Enviar mensaje" title="Enviar mensaje" disabled={!draft.trim()}><Send /></Button>}
        </div>
      </form>
    </div>
  );
}