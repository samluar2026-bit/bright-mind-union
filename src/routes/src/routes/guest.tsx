import { useEffect, useRef, useState, type FormEvent } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { ArrowLeft, LogIn, Plus, Send, Square, Trash2, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { LogoMark } from "@/components/brand/Logo";
import { Markdown } from "@/components/common/Markdown";
import { GuestAvatar, GuestAvatarPicker, guestAvatars } from "@/components/chat/GuestAvatarPicker";
import {
  createGuestThread,
  deleteGuestThread,
  emptyGuestStore,
  readGuestStore,
  updateGuestMessages,
  writeGuestStore,
  type GuestAvatarId,
  type GuestStore,
} from "@/lib/guest-storage";
import { sendGuestMessage } from "@/lib/guest.functions";
import type { GuestMessage } from "@/lib/guest-chat";

export const Route = createFileRoute("/guest")({
  head: () => ({
    meta: [
      { title: "Chat de invitado — POWERFUL AI" },
      { name: "description", content: "Conversa con Bright 1.0 eligiendo tu avatar de invitado, con historial guardado en tu navegador." },
      { property: "og:title", content: "Chat de invitado — POWERFUL AI" },
      { property: "og:description", content: "Prueba el chat de POWERFUL AI sin cuenta." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: GuestRoute,
});

function GuestRoute() {
  const [hydrated, setHydrated] = useState(false);
  const [store, setStore] = useState<GuestStore>(emptyGuestStore);
  const [hasEntered, setHasEntered] = useState(false);
  const [selectedAvatar, setSelectedAvatar] = useState<GuestAvatarId>("robot");

  useEffect(() => {
    if (typeof window === "undefined") return;
    const initial = readGuestStore(window.localStorage);
    setStore(initial);
    setSelectedAvatar(initial.selectedAvatar || "robot");
    setHydrated(true);
  }, []);

  const save = (next: GuestStore) => {
    setStore(next);
    if (typeof window !== "undefined") {
      writeGuestStore(window.localStorage, next);
    }
  };

  const handleEnter = () => {
    const threadId = crypto.randomUUID();
    const existing = store.profiles[selectedAvatar];
    if (!existing || existing.threads.length === 0) {
      save(createGuestThread(store, selectedAvatar, threadId));
    } else {
      save({ ...store, selectedAvatar });
    }
    setHasEntered(true);
  };

  if (!hydrated || !hasEntered) {
    return (
      <div className="fixed inset-0 z-40 flex h-dvh flex-col bg-background text-foreground">
        <header className="flex shrink-0 items-center justify-between border-b border-border px-4 py-3 sm:px-6">
          <Button asChild variant="ghost" size="sm" className="gap-2">
            <Link to="/auth"><ArrowLeft className="h-4 w-4" /> Volver</Link>
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link to="/auth"><LogIn className="h-4 w-4" /> Iniciar sesión</Link>
          </Button>
        </header>
        <GuestAvatarPicker
          selected={selectedAvatar}
          onSelect={(avatar) => setSelectedAvatar(avatar)}
          onEnter={handleEnter}
          ready={hydrated}
        />
      </div>
    );
  }

  return (
    <GuestChatArea
      avatar={selectedAvatar}
      store={store}
      onUpdateStore={save}
      onChangeAvatar={() => setHasEntered(false)}
    />
  );
}

function GuestChatArea({
  avatar,
  store,
  onUpdateStore,
  onChangeAvatar,
}: {
  avatar: GuestAvatarId;
  store: GuestStore;
  onUpdateStore: (s: GuestStore) => void;
  onChangeAvatar: () => void;
}) {
  const sendToBright = useServerFn(sendGuestMessage);
  const profile = store.profiles[avatar];
  const activeThread = profile?.threads.find((t) => t.id === profile.activeId) ?? profile?.threads[0];
  const messages: GuestMessage[] = activeThread?.messages ?? [];

  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const controller = useRef<AbortController | null>(null);
  const bottom = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);

  useEffect(() => () => { controller.current?.abort(); }, []);
  useEffect(() => { bottom.current?.scrollIntoView({ block: "end" }); }, [messages, busy]);

  const setMessagesForThread = (newMsgs: GuestMessage[]) => {
    if (!activeThread) return;
    onUpdateStore(updateGuestMessages(store, avatar, activeThread.id, newMsgs));
  };

  const handleNewChat = () => {
    if (busy) return;
    const newId = crypto.randomUUID();
    onUpdateStore(createGuestThread(store, avatar, newId));
    setError("");
    input.current?.focus();
  };

  const handleDeleteChat = () => {
    if (busy || !activeThread) return;
    onUpdateStore(deleteGuestThread(store, avatar, activeThread.id));
    setError("");
    input.current?.focus();
  };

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
          setMessagesForThread([...history, { role: "assistant", content: result.text }]);
          return;
        }
        if (result.state === "error") {
          setError(result.text);
          return;
        }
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
    if (!content || busy || !activeThread) return;
    const history: GuestMessage[] = [...messages, { role: "user" as const, content }];
    setMessagesForThread(history);
    setDraft("");
    void respond(history);
  };

  return (
    <div className="fixed inset-0 z-40 flex h-dvh flex-col bg-background text-foreground">
      <header className="flex shrink-0 items-center gap-3 border-b border-border px-3 py-3 sm:px-6">
        <Button asChild variant="ghost" size="icon" title="Volver al inicio" aria-label="Volver al inicio">
          <Link to="/auth"><ArrowLeft className="h-4 w-4" /></Link>
        </Button>
        <div className="flex items-center gap-2">
          <GuestAvatar avatar={avatar} className="h-8 w-8" />
          <div className="min-w-0">
            <h1 className="text-sm font-semibold sm:text-base leading-tight">Bright 1.0</h1>
            <span className="text-xs text-muted-foreground">{guestAvatars[avatar].label} (Invitado)</span>
          </div>
        </div>

        <div className="ml-auto flex items-center gap-1 sm:gap-2">
          <Button variant="ghost" size="sm" onClick={onChangeAvatar} className="gap-1.5 text-xs">
            <Users className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Cambiar avatar</span>
          </Button>
          <Button variant="ghost" size="icon" title="Nuevo chat" aria-label="Nuevo chat" disabled={busy} onClick={handleNewChat}>
            <Plus className="h-4 w-4" />
          </Button>
          <Button variant="ghost" size="icon" title="Borrar chat actual" aria-label="Borrar chat actual" disabled={busy || !messages.length} onClick={handleDeleteChat}>
            <Trash2 className="h-4 w-4" />
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link to="/auth"><LogIn className="h-4 w-4" /> <span className="hidden sm:inline">Iniciar sesión</span></Link>
          </Button>
        </div>
      </header>

      <p className="shrink-0 border-b border-border bg-muted/30 px-4 py-1.5 text-center text-xs text-muted-foreground">
        Conversaciones guardadas en tu navegador para este avatar · Sin cuenta
      </p>

      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto flex min-h-full w-full max-w-3xl flex-col px-4 py-8 sm:px-6">
          {!messages.length && (
            <div className="flex flex-1 flex-col items-center justify-center gap-3 py-12 text-center">
              <GuestAvatar avatar={avatar} className="h-20 w-20" />
              <h2 className="font-display text-2xl font-semibold">Bright 1.0</h2>
              <p className="text-muted-foreground">¿Qué tienes en mente hoy, pe?</p>
            </div>
          )}

          <div className="space-y-6">
            {messages.map((message, index) =>
              message.role === "user" ? (
                <div key={index} className="flex justify-end">
                  <p className="max-w-[88%] whitespace-pre-wrap break-words rounded-2xl bg-primary/10 px-4 py-3 text-[16px] leading-relaxed">
                    {message.content}
                  </p>
                </div>
              ) : (
                <article key={index} className="min-w-0 break-words">
                  <div className="mb-2 flex items-center gap-2 text-sm font-semibold">
                    <LogoMark className="h-5 w-5" /> Bright 1.0
                  </div>
                  <Markdown>{message.content}</Markdown>
                </article>
              )
            )}

            {busy && (
              <div role="status" className="flex items-center gap-3 text-sm text-muted-foreground">
                <LogoMark className="h-6 w-6 motion-safe:animate-pulse" /> Preparando la respuesta…
              </div>
            )}

            {error && (
              <div role="alert" className="text-sm text-destructive">
                <p>{error}</p>
                <Button variant="outline" className="mt-3" onClick={() => void respond(messages)}>Reintentar</Button>
              </div>
            )}
          </div>
          <div ref={bottom} />
        </div>
      </div>

      <form onSubmit={submit} className="mx-auto w-full max-w-3xl shrink-0 px-4 pb-5 pt-3 sm:px-6">
        <div className="flex items-end gap-2 rounded-xl border border-border bg-card p-2 shadow-sm">
          <Textarea
            ref={input}
            aria-label="Mensaje para Bright"
            placeholder="Escribe un mensaje…"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            rows={2}
            disabled={busy}
            className="max-h-40 min-h-12 resize-none border-0 bg-transparent shadow-none focus-visible:ring-0"
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                e.currentTarget.form?.requestSubmit();
              }
            }}
          />
          {busy ? (
            <Button type="button" variant="outline" size="icon" aria-label="Detener respuesta" onClick={stop}>
              <Square className="h-4 w-4" />
            </Button>
          ) : (
            <Button type="submit" variant="brand" size="icon" aria-label="Enviar mensaje" disabled={!draft.trim()}>
              <Send className="h-4 w-4" />
            </Button>
          )}
        </div>
      </form>
    </div>
  );
      }
                
