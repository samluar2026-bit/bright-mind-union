import { useEffect, useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, Loader2, Send } from "lucide-react";
import { sendGuestMessage } from "@/lib/guest.functions";
import { GuestAvatar, GuestAvatarPicker, guestAvatars } from "@/components/chat/GuestAvatarPicker";
import {
  createGuestThread, emptyGuestStore, readGuestStore, updateGuestMessages, writeGuestStore,
  type GuestAvatarId, type GuestMessage, type GuestStore,
} from "@/lib/guest-storage";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

export const Route = createFileRoute("/guest")({
  head: () => ({ meta: [{ title: "Chat de invitado — POWERFUL AI" }] }),
  component: GuestPage,
});

function GuestPage() {
  const [store, setStore] = useState<GuestStore>(emptyGuestStore);
  const [ready, setReady] = useState(false);
  const [entered, setEntered] = useState(false);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    try {
      const saved = readGuestStore(window.localStorage);
      setStore(saved);
    } catch {
      setStore(emptyGuestStore());
    } finally {
      setReady(true);
    }
  }, []);

  const avatar = store.selectedAvatar;
  const profile = store.profiles[avatar];
  const activeThread = profile?.threads.find((thread) => thread.id === profile.activeId) ?? profile?.threads[0];
  const messages = activeThread?.messages ?? [];
  const canSend = draft.trim().length > 0 && !busy;

  const save = (next: GuestStore) => {
    setStore(next);
    try { writeGuestStore(window.localStorage, next); } catch { /* Storage may be disabled. */ }
  };

  const enter = () => {
    const current = store.profiles[avatar];
    if (current?.threads.some((thread) => thread.id === current.activeId)) {
      setEntered(true);
      return;
    }
    save(createGuestThread(store, avatar, crypto.randomUUID()));
    setEntered(true);
  };

  const send = async () => {
    const content = draft.trim();
    if (!content || busy) return;
    const threadId = activeThread?.id ?? crypto.randomUUID();
    const nextMessages: GuestMessage[] = [...messages, { role: "user", content }];
    let nextStore = store;
    if (!activeThread) nextStore = createGuestThread(store, avatar, threadId);
    nextStore = updateGuestMessages(nextStore, avatar, threadId, nextMessages);
    save(nextStore);
    setDraft("");
    setBusy(true);
    try {
      const result = await sendGuestMessage({ data: { messages: nextMessages } });
      if (result.state === "done" && result.text.trim()) {
        const completed = [...nextMessages, { role: "assistant" as const, content: result.text }];
        save(updateGuestMessages(nextStore, avatar, threadId, completed));
      } else if (result.state === "waiting") {
        const waiting = [...nextMessages, { role: "assistant" as const, content: "La IA está ocupada. Puedes volver a enviar tu mensaje en un momento." }];
        save(updateGuestMessages(nextStore, avatar, threadId, waiting));
      } else {
        const failed = [...nextMessages, { role: "assistant" as const, content: result.text || "No se pudo completar la respuesta." }];
        save(updateGuestMessages(nextStore, avatar, threadId, failed));
      }
    } catch {
      const failed = [...nextMessages, { role: "assistant" as const, content: "No se pudo conectar con Bright. Inténtalo de nuevo." }];
      save(updateGuestMessages(nextStore, avatar, threadId, failed));
    } finally {
      setBusy(false);
    }
  };

  if (!ready) return <main className="grid min-h-[70dvh] place-items-center"><Loader2 className="h-6 w-6 animate-spin" /></main>;

  if (!entered) {
    return <div className="flex min-h-[calc(100dvh-3.5rem)] flex-col">
      <div className="mx-auto flex w-full max-w-lg justify-start px-6 pt-5"><Button asChild variant="ghost"><Link to="/auth"><ArrowLeft className="mr-2 h-4 w-4" />Volver</Link></Button></div>
      <GuestAvatarPicker selected={avatar} onSelect={(next) => save({ ...store, selectedAvatar: next })} onEnter={enter} ready={ready} />
    </div>;
  }

  return <main className="mx-auto flex min-h-[calc(100dvh-3.5rem)] w-full max-w-3xl flex-col px-4 py-5">
    <header className="mb-4 flex items-center justify-between border-b border-border pb-4">
      <div className="flex items-center gap-3">
        <GuestAvatar avatar={avatar} />
        <div><h1 className="font-semibold">Bright · Invitado {guestAvatars[avatar].label}</h1><p className="text-xs text-muted-foreground">Chat temporal, guardado en este navegador</p></div>
      </div>
      <Button asChild variant="outline" size="sm"><Link to="/auth">Salir</Link></Button>
    </header>
    <section aria-live="polite" className="flex-1 space-y-4 overflow-y-auto py-3">
      {messages.length === 0 && <div className="py-16 text-center"><h2 className="text-xl font-semibold">¿Qué quieres preguntarle a Bright?</h2><p className="mt-2 text-sm text-muted-foreground">El modo invitado permite conversar por texto. No incluye archivos, memoria ni herramientas.</p></div>}
      {messages.map((message, index) => <div key={index} className={message.role === "user" ? "ml-auto max-w-[85%] rounded-2xl bg-primary px-4 py-3 text-primary-foreground" : "mr-auto max-w-[90%] whitespace-pre-wrap rounded-2xl border border-border bg-card px-4 py-3"}>{message.content}</div>)}
      {busy && <div className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />Bright está preparando la respuesta…</div>}
    </section>
    <form className="mt-4 flex items-end gap-2 border-t border-border pt-4" onSubmit={(event) => { event.preventDefault(); void send(); }}>
      <Textarea value={draft} onChange={(event) => setDraft(event.target.value)} placeholder="Escribe un mensaje…" rows={2} className="min-h-12 resize-none" disabled={busy} />
      <Button type="submit" size="icon" disabled={!canSend} aria-label="Enviar mensaje"><Send className="h-4 w-4" /></Button>
    </form>
    <p className="mt-2 text-center text-xs text-muted-foreground">Las conversaciones de invitado se guardan solo en este navegador y no se vinculan a una cuenta.</p>
  </main>;
}
