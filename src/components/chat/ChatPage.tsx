import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  ArrowUp, Brain, Check, Copy, FileText, Globe, Heart, Loader2, MessageSquarePlus, MoreHorizontal, PanelLeft, Paperclip, Pencil, Pin, PinOff, Share2, Video, Volume2, Pause, Play, UserRound,
  RefreshCw, Search, SlidersHorizontal, Sparkles, Square, Trash2, X, ExternalLink, AlertTriangle, Phone,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { useCurrentPlan } from "@/lib/queries";
import { usePrefs, LANGUAGES } from "@/lib/prefs";
import { streamAi, statusLabel, AiError, type AiStatus, type Source, type Step } from "@/lib/ai-client";
import { ReasoningPanel } from "@/components/chat/ReasoningPanel";
import { extractMessageForm, MessageFormCard } from "@/components/chat/MessageForm";
import { VoiceButton } from "@/components/chat/VoiceButton";
import { CallOverlay } from "@/components/chat/CallOverlay";
import { chooseSpanishVoice } from "@/lib/browser-voice";
import { ACCEPT, docsFor, fileToAttachment, imageDataUrl, storable, uploadImage, videoToAttachment, type Attachment, type ImageAtt } from "@/lib/chat-files";
import { Markdown } from "@/components/common/Markdown";
import { MusicCard } from "@/components/chat/MusicCard";
import { parseMusicBlock, parseStoredMusic, visibleMusicText, type MusicSpec } from "@/lib/browser-music";
import { Logo, LogoMark } from "@/components/brand/Logo";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useSmartMemory } from "@/hooks/use-smart-memory";

const BRAND_MODEL = "Bright 1.0";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import type { Json } from "@/integrations/supabase/types";

type Convo = { id: string; title: string; pinned: boolean; updated_at: string };
type ChatMsg = {
  id: string;
  saved: boolean;
  role: "user" | "assistant";
  content: string;
  attachments: Attachment[];
  sources: Source[];
  reasoning?: string;
  steps?: Step[];
  thoughtMs?: number | null;
  model?: string | null;
  music?: MusicSpec;
  pending?: boolean;
  status?: AiStatus | undefined;
  statusDetail?: string | undefined;
  error?: string | undefined;
};

const SUGGESTIONS = [
  "Explícame la computación cuántica como si tuviera 15 años",
  "¿Cuáles son las noticias de tecnología más importantes de hoy?",
  "Escríbeme una función en TypeScript que valide un correo",
  "Resume esta página: https://es.wikipedia.org/wiki/Inteligencia_artificial",
];

/** Removes the search tool's internal citation marks (e.g. 【6†L16-L22】) from answers. */
export const cleanCitations = (t: string) => t.replace(/【[^】]*†[^】]*】/g, "");

const isMusicAttachment = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && "kind" in value && value.kind === "music";

function isGratitudeReply(text: string) {
  const opening = text.trim().slice(0, 220).toLowerCase();
  return /^(?:¡|¿)?(?:muchas gracias|mil gracias|gracias(?: de nuevo| por\b|,|\.|!|\s|$)|te agradezco|agradezco|ha sido un placer|un placer ayudarte|me alegra (?:haber|poder) ayud(?:arte|arte)|encantad[oa] de ayudar|con gusto|no hay de qué|de nada|a ti también)/i.test(opening)
    || /\b(?:me alegra haberte ayudado|encantado de haberte ayudado|fue un placer ayudarte)\b/i.test(opening);
}

const errorText = (e: unknown) => (e instanceof AiError || e instanceof Error ? e.message : "No se pudo completar la respuesta.");

export function ChatPage() {
  const params = useParams({ strict: false }) as { threadId?: string };
  const threadId = params.threadId;
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { user } = useAuth();
  const { plan } = useCurrentPlan();
  const [prefs, setPrefs] = usePrefs();

  const [msgs, setMsgs] = useState<ChatMsg[]>([]);
  const [input, setInput] = useState("");
  const [atts, setAtts] = useState<Attachment[]>([]);
  const [reading, setReading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [quotaWarning, setQuotaWarning] = useState(false);
  const [geminiFallbackNotice, setGeminiFallbackNotice] = useState(false);
  const [sideOpen, setSideOpen] = useState(false);
  const [callOpen, setCallOpen] = useState(false);
  const [notFound, setNotFound] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const geminiFallbackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const ownThreadRef = useRef<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const stickRef = useRef(true);
  const fileRef = useRef<HTMLInputElement>(null);
  const taRef = useRef<HTMLTextAreaElement>(null);
  const typedOverlayRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (typedOverlayRef.current && taRef.current) typedOverlayRef.current.scrollTop = taRef.current.scrollTop;
  }, [input]);

  const convos = useQuery({
    queryKey: ["conversations", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase.from("conversations").select("id,title,pinned,updated_at").order("pinned", { ascending: false }).order("updated_at", { ascending: false }).limit(300);
      if (error) throw error;
      return data as Convo[];
    },
  });

  // Load the selected conversation (skip the one we just created while it streams)
  useEffect(() => {
    setNotFound(false);
    if (!threadId) {
      if (!busy) setMsgs([]);
      return;
    }
    if (ownThreadRef.current === threadId) return;
    let cancelled = false;
    abortRef.current?.abort();
    setMsgs([]);
    (async () => {
      const { data: c } = await supabase.from("conversations").select("id").eq("id", threadId).maybeSingle();
      if (cancelled) return;
      if (!c) return setNotFound(true);
      const { data, error } = await supabase.from("messages").select("*").eq("conversation_id", threadId).order("created_at");
      if (cancelled) return;
      if (error) return toast.error("No se pudieron cargar los mensajes.");
      setMsgs(
        data.map((m) => {
          const storedAttachments = Array.isArray(m.attachments) ? m.attachments : [];
          const musicEntry = storedAttachments.find(isMusicAttachment);
          return {
            id: m.id,
            saved: true,
            role: m.role === "assistant" ? "assistant" : "user",
            content: m.content,
            attachments: storedAttachments.filter((item) => !isMusicAttachment(item)) as unknown as Attachment[],
            music: parseStoredMusic(musicEntry),
            sources: (Array.isArray(m.sources) ? m.sources : []) as unknown as Source[],
            reasoning: m.reasoning ?? "",
            steps: (Array.isArray(m.steps) ? m.steps : []) as unknown as Step[],
            thoughtMs: m.thought_ms,
            model: m.model,
          };
        }),
      );
      stickRef.current = true;
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [threadId]);

  // Auto-scroll while the answer streams, unless the user scrolled up
  useEffect(() => {
    const el = scrollRef.current;
    if (el && stickRef.current) el.scrollTop = el.scrollHeight;
  }, [msgs]);

  useEffect(() => () => abortRef.current?.abort(), []);
  useEffect(() => () => {
    if (geminiFallbackTimerRef.current) clearTimeout(geminiFallbackTimerRef.current);
  }, []);

  const patchMsg = (id: string, p: Partial<ChatMsg> | ((m: ChatMsg) => Partial<ChatMsg>)) =>
    setMsgs((list) => list.map((m) => (m.id === id ? { ...m, ...(typeof p === "function" ? p(m) : p) } : m)));

  /** Streams an assistant answer for `history` (ending with a user message) and saves it. */
  const generate = useCallback(
    async (history: ChatMsg[], convId: string) => {
      const tempId = `tmp-${crypto.randomUUID()}`;
      setMsgs([...history, { id: tempId, saved: false, role: "assistant", content: "", attachments: [], sources: [], pending: true, status: "connecting" }]);
      stickRef.current = true;
      setBusy(true);
      const ctrl = new AbortController();
      abortRef.current = ctrl;

      let streamed = "";
      let music: MusicSpec | undefined;
      let model: string | undefined;
      let sources: Source[] = [];
      let failed: string | undefined;
      let reasoning = "";
      let steps: Step[] = [];
      const startedAt = Date.now();
      let thoughtMs: number | null = null;
      const upsertStep = (st: Step) => {
        const i = steps.findIndex((x) => x.id === st.id);
        steps = i >= 0 ? steps.map((x, j) => (j === i ? { ...x, ...st, state: x.state === "ok" && st.state === "run" ? "ok" : st.state } : x)) : [...steps, { ...st, at: reasoning.length }];
        patchMsg(tempId, { steps });
      };
      try {
        const lastIdx = history.length - 1;
        const apiMessages = await Promise.all(
          history.map(async (m, i) => {
            const visualAttachments = m.attachments.flatMap((a) =>
              a.kind === "image" ? [a] : a.kind === "video" ? a.frames.map((frame) => frame.image) : [],
            );
            const images =
              i === lastIdx && m.role === "user"
                ? (await Promise.all(visualAttachments.map(imageDataUrl))).filter((x): x is string => !!x)
                : [];
            const videos = m.attachments.filter((a) => a.kind === "video");
            const videoContext = videos.map((v) =>
              `Vídeo adjunto "${v.name}" (duración ${v.duration.toFixed(1)} segundos). Fotogramas analizados en: ${v.frames.map((f) => `${f.timestamp.toFixed(1)} s`).join(", ")}. Analiza estos fotogramas en orden como muestras del vídeo; distingue lo visible de lo que no puede confirmarse.`,
            ).join("\n");
            const docs = docsFor(m.attachments, i === lastIdx);
            const messageContent = [m.content, videoContext].filter(Boolean).join("\n\n");
            return { role: m.role, content: messageContent, ...(docs.length ? { docs } : {}), ...(images.length ? { images } : {}) };
          }),
        );
        const res = await streamAi(
          { mode: "chat", messages: apiMessages, model: prefs.model, temperature: prefs.temperature, language: prefs.language, webSearch: prefs.webSearch, instructions: prefs.instructions },
          {
            onDelta: (d) => {
              if (thoughtMs === null && (reasoning || steps.length)) {
                thoughtMs = Date.now() - startedAt;
                patchMsg(tempId, { thoughtMs });
              }
              streamed += d;
              patchMsg(tempId, { content: visibleMusicText(streamed) });
            },
            onStatus: (s, info) => patchMsg(tempId, { status: s, statusDetail: info?.detail }),
            onModel: (mo) => patchMsg(tempId, { model: mo }),
            onQuotaWarning: () => setQuotaWarning(true),
            onProviderFallback: () => {
              setGeminiFallbackNotice(true);
              if (geminiFallbackTimerRef.current) clearTimeout(geminiFallbackTimerRef.current);
              geminiFallbackTimerRef.current = setTimeout(() => setGeminiFallbackNotice(false), 10_000);
            },
            onReset: () => {
              streamed = "";
              music = undefined;
              model = undefined;
              sources = [];
              reasoning = "";
              steps = [];
              thoughtMs = null;
              patchMsg(tempId, { content: "", music: undefined, model: null, sources: [], reasoning: "", steps: [], thoughtMs: null, error: undefined });
            },
            onSources: (s) => patchMsg(tempId, { sources: s }),
            onReasoning: (r) => {
              reasoning += r;
              patchMsg(tempId, { reasoning });
            },
            onStep: upsertStep,
          },
          ctrl.signal,
        );
        streamed = res.text || streamed;
        const parsedMusic = parseMusicBlock(streamed);
        streamed = parsedMusic.text;
        music = parsedMusic.music;
        patchMsg(tempId, { content: cleanCitations(streamed), music });
        model = res.model;
        sources = res.sources;
      } catch (e) {
        failed = errorText(e);
      }
      // Whatever was still running when the answer ended is finished (or failed if nothing came back).
      steps = steps.map((x) => (x.state === "run" ? { ...x, state: streamed ? "ok" : "fail" } : x));
      if (thoughtMs === null && (reasoning || steps.length)) thoughtMs = Date.now() - startedAt;
      patchMsg(tempId, { steps, thoughtMs });
      if (failed && !streamed && !music) {
        patchMsg(tempId, { pending: false, error: failed });
        toast.error(failed);
      } else if (streamed || music) {
        const { data, error } = await supabase
          .from("messages")
          .insert({ conversation_id: convId, role: "assistant", content: cleanCitations(streamed), attachments: (music ? [{ kind: "music", ...music }] : []) as unknown as NonNullable<Json>, model: model ?? null, sources: sources as unknown as NonNullable<Json>, reasoning, steps: steps as unknown as NonNullable<Json>, thought_ms: thoughtMs })
          .select("id")
          .single();
        if (error) toast.error("La composición se generó, pero no se pudo guardar en el chat.");
        patchMsg(tempId, { id: data?.id ?? tempId, saved: !error, pending: false, status: "done", error: failed, music });
        await supabase.from("conversations").update({ updated_at: new Date().toISOString(), model: model ?? null }).eq("id", convId);
      } else {
        // Cancelled before any text
        setMsgs((list) => list.filter((m) => m.id !== tempId));
      }
      setBusy(false);
      abortRef.current = null;
      qc.invalidateQueries({ queryKey: ["conversations"] });
      qc.invalidateQueries({ queryKey: ["my-usage"] });
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [prefs, qc],
  );

  /** Sends a user message after `prior` messages (used for new messages and edits). */
  const send = async (text: string, attachments: Attachment[], prior: ChatMsg[]) => {
    if (busy || !user) return;
    const content = text.trim();
    if (!content && !attachments.length) return;
    setBusy(true);
    try {
      let convId = threadId;
      if (!convId) {
        const title = (content || attachments[0]?.name || "Nueva conversación").replace(/\s+/g, " ").slice(0, 60);
        const { data, error } = await supabase.from("conversations").insert({ title }).select("id").single();
        if (error || !data) throw new Error("No se pudo crear la conversación.");
        convId = data.id;
        ownThreadRef.current = convId;
        navigate({ to: "/chat/$threadId", params: { threadId: convId }, replace: true });
      }
      const uploaded = await Promise.all(attachments.map(async (a) => {
        if (a.kind === "image") return uploadImage(user.id, a);
        if (a.kind === "video") return { ...a, frames: await Promise.all(a.frames.map(async (frame) => ({ ...frame, image: await uploadImage(user.id, frame.image) }))) };
        return a;
      }));
      const { data: um, error: ue } = await supabase
        .from("messages")
        .insert({ conversation_id: convId, role: "user", content, attachments: storable(uploaded) as unknown as NonNullable<Json> })
        .select("id")
        .single();
      if (ue || !um) throw new Error("No se pudo guardar tu mensaje.");
      const userMsg: ChatMsg = { id: um.id, saved: true, role: "user", content, attachments: uploaded, sources: [] };
      setInput("");
      setAtts([]);
      await generate([...prior, userMsg], convId);
    } catch (e) {
      setBusy(false);
      toast.error(errorText(e));
    }
  };

  const deleteFrom = async (index: number) => {
    const ids = msgs.slice(index).filter((m) => m.saved).map((m) => m.id);
    if (ids.length) await supabase.from("messages").delete().in("id", ids);
  };

  const regenerate = async () => {
    if (busy || !threadId) return;
    const lastUser = msgs.map((m) => m.role).lastIndexOf("user");
    if (lastUser < 0) return;
    await deleteFrom(lastUser + 1);
    await generate(msgs.slice(0, lastUser + 1), threadId);
  };

  const editAndResend = async (index: number, text: string) => {
    if (busy) return;
    const original = msgs[index];
    if (!original) return;
    await deleteFrom(index);
    const prior = msgs.slice(0, index);
    setMsgs(prior);
    await send(text, original.attachments, prior);
  };

  const addFiles = async (files: FileList | File[]) => {
    const list = Array.from(files);
    if (!list.length) return;
    setReading(true);
    const maxMb = Math.min(plan?.max_file_mb ?? 4, 10);
    for (const f of list) {
      try {
        const isMp4 = f.type === "video/mp4" || /\.mp4$/i.test(f.name);
        const att = isMp4 ? await videoToAttachment(f) : await fileToAttachment(f, maxMb);
        setAtts((cur) => {
          if (att.kind === "video" && cur.some((a) => a.kind === "video" || a.kind === "image")) {
            toast.error("Adjunta un vídeo por mensaje y no lo combines con imágenes.");
            return cur;
          }
          if (att.kind === "image" && (cur.some((a) => a.kind === "video") || cur.filter((a) => a.kind === "image").length >= 10)) {
            toast.error("Máximo 10 imágenes de referencia por mensaje; no se pueden combinar con un vídeo.");
            return cur;
          }
          if (cur.length >= 6) {
            toast.error("Máximo 6 archivos por mensaje.");
            return cur;
          }
          if (att.kind === "doc" && att.truncated) toast.message(`"${att.name}" es enorme: se leerán sus primeros 2 millones de caracteres.`);
          return [...cur, att];
        });
      } catch (e) {
        toast.error(errorText(e));
      }
    }
    setReading(false);
  };

  const newChat = () => {
    abortRef.current?.abort();
    ownThreadRef.current = null;
    setMsgs([]);
    setSideOpen(false);
    navigate({ to: "/chat" });
    setTimeout(() => taRef.current?.focus(), 50);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === "o") {
        e.preventDefault();
        newChat();
      }
      if (e.key === "Escape" && abortRef.current) abortRef.current.abort();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const messageActionsRef = useRef({
    regenerate: () => {},
    edit: (_index: number, _text: string) => {},
    submitForm: (_index: number, _prompt: string) => {},
  });
  messageActionsRef.current = {
    regenerate,
    edit: editAndResend,
    submitForm: (index, prompt) => { void send(prompt, [], msgs.slice(0, index + 1)); },
  };
  const handleMessageRegenerate = useCallback(() => messageActionsRef.current.regenerate(), []);
  const handleMessageEdit = useCallback((index: number, text: string) => messageActionsRef.current.edit(index, text), []);
  const handleMessageFormSubmit = useCallback((index: number, prompt: string) => messageActionsRef.current.submitForm(index, prompt), []);

  const lastAssistant = msgs.length && msgs[msgs.length - 1]?.role === "assistant" ? msgs.length - 1 : -1;

  const sidebar = (
    <ConversationList
      convos={convos.data ?? []}
      loading={convos.isLoading}
      activeId={threadId}
      onNew={newChat}
      onPick={() => setSideOpen(false)}
      onChanged={() => void qc.invalidateQueries({ queryKey: ["conversations"] })}
      onDeleted={(id) => {
        if (id === threadId) newChat();
      }}
    />
  );

  return (
    <div className="flex h-dvh overflow-hidden">
      {callOpen && <CallOverlay onClose={() => setCallOpen(false)} />}
      <aside className="hidden w-72 shrink-0 border-r border-border/60 bg-card/40 lg:flex lg:flex-col">{sidebar}</aside>
      <Sheet open={sideOpen} onOpenChange={setSideOpen}>
        <SheetContent side="left" className="flex w-[300px] flex-col p-0">
          <SheetHeader className="border-b p-4">
            <SheetTitle className="text-left">Conversaciones</SheetTitle>
          </SheetHeader>
          {sidebar}
        </SheetContent>
      </Sheet>

      <section
        className={cn("relative flex min-w-0 flex-1 flex-col", dragOver && "ring-2 ring-inset ring-primary/50")}
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragOver(false);
          addFiles(e.dataTransfer.files);
        }}
      >
        <div className="flex h-12 shrink-0 items-center gap-2 border-b border-border/60 px-3">
          <Button variant="ghost" size="icon" className="lg:hidden" onClick={() => setSideOpen(true)} aria-label="Ver conversaciones">
            <PanelLeft />
          </Button>
          <p className="min-w-0 flex-1 truncate text-sm font-medium">
            {threadId ? (convos.data?.find((c) => c.id === threadId)?.title ?? "Conversación") : "Nueva conversación"}
          </p>
          <ChatSettings prefs={prefs} setPrefs={setPrefs} />
          <Button variant="ghost" size="icon" disabled={busy} onClick={() => setCallOpen(true)} aria-label="Llamar a Bright" title="Llamar a Bright"><Phone /></Button>
          <Button variant="ghost" size="icon" onClick={newChat} aria-label="Nuevo chat" title="Nuevo chat (Ctrl+Shift+O)">
            <MessageSquarePlus />
          </Button>
        </div>

        {quotaWarning && (
          <div role="status" aria-live="polite" className="flex shrink-0 items-start gap-3 border-b border-red-300 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-900/70 dark:bg-red-950/50 dark:text-red-200">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
            <p className="min-w-0">¡Oh! Nuestros usuarios reportaron que POWERFUL AI podría estar sin cuota. Las respuestas podrían fallar, mostrar errores, no funcionar o tardar más de lo habitual.</p>
          </div>
        )}
        {geminiFallbackNotice && (
          <div role="alert" aria-live="assertive" className="flex shrink-0 items-start gap-3 border-b border-red-800 bg-red-600 px-4 py-3 text-sm text-white shadow-sm">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <p className="font-semibold">¡Oh! POWERFUL AI se ha conectado a Gemini</p>
              <p className="mt-0.5 text-red-50">Algunas herramientas podrían no estar disponibles. Si una respuesta necesita búsqueda web, Bright te avisará cuando no pueda verificarla y no presentará resultados inventados.</p>
            </div>
            <span className="shrink-0 rounded-md border border-white/30 px-2 py-1 text-xs font-semibold">Código 203</span>
          </div>
        )}

        <div
          ref={scrollRef}
          onScroll={(e) => {
            const el = e.currentTarget;
            stickRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
          }}
          className="flex-1 overflow-y-auto"
        >
          {notFound ? (
            <div className="mx-auto mt-24 max-w-sm px-4 text-center">
              <AlertTriangle className="mx-auto h-8 w-8 text-muted-foreground" />
              <p className="mt-3 font-semibold">Conversación no encontrada</p>
              <p className="mt-1 text-sm text-muted-foreground">Puede que se haya eliminado.</p>
              <Button className="mt-4" variant="brand" onClick={newChat}>Empezar un chat nuevo</Button>
            </div>
          ) : msgs.length === 0 ? (
            threadId ? (
              <div className="grid h-full place-items-center"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>
            ) : (
              <EmptyState onPick={(s) => send(s, [], [])} />
            )
          ) : (
            <div className="mx-auto flex max-w-[52rem] flex-col gap-7 px-3 py-6 sm:px-5">
              {msgs.map((m, i) => (
                <MessageRow
                  key={m.id}
                  msg={m}
                  avatarUrl={typeof user?.user_metadata?.avatar_url === "string" ? user.user_metadata.avatar_url : typeof user?.user_metadata?.picture === "string" ? user.user_metadata.picture : undefined}
                  canRegenerate={i === lastAssistant && !busy && !m.pending}
                  canEdit={m.role === "user" && !busy}
                  onRegenerate={handleMessageRegenerate}
                  messageIndex={i}
                  onEdit={handleMessageEdit}
                  onMessageFormSubmit={handleMessageFormSubmit}
                />
              ))}
            </div>
          )}
        </div>

        <div className="shrink-0 border-t border-border/60 bg-background/80 px-3 pb-[max(env(safe-area-inset-bottom),0.75rem)] pt-3 backdrop-blur sm:px-5">
          <div className="mx-auto max-w-[52rem]">
            {(atts.length > 0 || reading) && (
              <div className="mb-2 flex flex-wrap gap-2">
                {atts.map((a, i) => (
                  <AttachmentChip key={i} att={a} onRemove={() => setAtts((cur) => cur.filter((_, j) => j !== i))} />
                ))}
                {reading && (
                  <span className="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs text-muted-foreground">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" /> Leyendo archivo…
                  </span>
                )}
              </div>
            )}
            <div className="glass flex items-end gap-1 rounded-2xl p-1.5 shadow-card focus-within:ring-2 focus-within:ring-primary/40">
              <input ref={fileRef} type="file" multiple accept={ACCEPT} className="hidden" onChange={(e) => { if (e.target.files) addFiles(e.target.files); e.target.value = ""; }} />
              <VoiceButton
                disabled={busy}
                language={prefs.language}
                onText={(t) => {
                  setInput((cur) => (cur.trim() ? `${cur.trimEnd()} ${t}` : t));
                  setTimeout(() => taRef.current?.focus(), 30);
                }}
              />
              <Button variant="ghost" size="icon" className="shrink-0" onClick={() => fileRef.current?.click()} aria-label="Adjuntar archivos o imágenes" title="Adjuntar MP4 (hasta 899 MB), imágenes, PDF o documentos">
                <Paperclip />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className={cn("shrink-0", prefs.webSearch && "bg-primary/15 text-primary")}
                onClick={() => setPrefs({ webSearch: !prefs.webSearch })}
                aria-pressed={prefs.webSearch}
                aria-label="Búsqueda web"
                title={prefs.webSearch ? "Búsqueda web activada" : "Activar búsqueda web real"}
              >
                <Globe />
              </Button>
              <div className="relative min-w-0 flex-1">
                <div
                  key={input}
                  ref={typedOverlayRef}
                  aria-hidden="true"
                  className="bright-typed-text pointer-events-none absolute inset-0 overflow-hidden whitespace-pre-wrap break-words px-1 py-2.5 text-base leading-6 text-foreground md:text-sm md:leading-5"
                >
                  {input}
                </div>
                <Textarea
                  ref={taRef}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onScroll={(e) => {
                    const overlay = e.currentTarget.previousElementSibling as HTMLDivElement | null;
                    if (overlay) overlay.scrollTop = e.currentTarget.scrollTop;
                  }}
                  onPaste={(e) => {
                    const files = Array.from(e.clipboardData.files);
                    if (files.length) {
                      e.preventDefault();
                      addFiles(files);
                    }
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                      e.preventDefault();
                      send(input, atts, msgs);
                    }
                  }}
                  placeholder={prefs.webSearch ? "Pregunta algo actual, buscaré en la web…" : "Escribe tu mensaje…"}
                  rows={1}
                  className="relative max-h-48 min-h-10 w-full resize-none border-0 bg-transparent px-1 py-2.5 text-transparent caret-primary selection:bg-primary/25 focus-visible:ring-0"
                />
              </div>
              {busy ? (
                <Button size="icon" variant="secondary" className="shrink-0 rounded-xl" onClick={() => abortRef.current?.abort()} aria-label="Detener generación">
                  <Square className="fill-current" />
                </Button>
              ) : (
                <Button size="icon" variant="brand" className="shrink-0 rounded-xl" disabled={reading || (!input.trim() && !atts.length)} onClick={() => send(input, atts, msgs)} aria-label="Enviar">
                  <ArrowUp />
                </Button>
              )}
            </div>
            <p className="mt-1.5 text-center text-[11px] text-muted-foreground">
              La IA puede equivocarse. Verifica la información importante. {plan && <>· Plan {plan.name}</>}
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}

function EmptyState({ onPick }: { onPick: (s: string) => void }) {
  return (
    <div className="mx-auto flex max-w-2xl flex-col items-center px-4 pb-10 pt-16 text-center sm:pt-24">
      <Logo compact className="scale-150" />
      <h1 className="mt-6 font-display text-2xl font-bold sm:text-3xl">¿En qué te ayudo hoy?</h1>
      <p className="mt-2 text-sm text-muted-foreground">Pregunta lo que quieras, activa la búsqueda web, pega un enlace para leerlo o adjunta imágenes, PDF y HTML.</p>
      <div className="mt-8 grid w-full gap-2 sm:grid-cols-2">
        {SUGGESTIONS.map((s) => (
          <button key={s} onClick={() => onPick(s)} className="glass rounded-xl px-4 py-3 text-left text-sm transition hover:border-primary/50 hover:bg-accent/60">
            <Sparkles className="mb-1 h-4 w-4 text-neon" />
            {s}
          </button>
        ))}
      </div>
    </div>
  );
}

function AttachmentChip({ att, onRemove }: { att: Attachment; onRemove?: () => void }) {
  return (
    <span className="group relative inline-flex max-w-[220px] items-center gap-2 rounded-lg border bg-card px-2 py-1.5 text-xs">
      {att.kind === "image" ? <AttImage att={att} className="h-9 w-9 rounded object-cover" /> : att.kind === "video" ? <Video className="h-4 w-4 shrink-0 text-neon" /> : <FileText className="h-4 w-4 shrink-0 text-neon" />}
      <span className="truncate">{att.name}</span>
      {onRemove && (
        <button onClick={onRemove} className="rounded p-0.5 text-muted-foreground hover:bg-accent hover:text-foreground" aria-label={`Quitar ${att.name}`}>
          <X className="h-3.5 w-3.5" />
        </button>
      )}
    </span>
  );
}

function AttImage({ att, className }: { att: ImageAtt; className?: string }) {
  const signed = useQuery({
    queryKey: ["signed-url", att.path],
    enabled: !att.dataUrl && !!att.path,
    staleTime: 50 * 60_000,
    queryFn: async () => {
      const { data } = await supabase.storage.from("attachments").createSignedUrl(att.path!, 3600);
      return data?.signedUrl ?? null;
    },
  });
  const src = att.dataUrl ?? signed.data;
  if (!src) return <span className={cn("block animate-pulse bg-muted", className)} />;
  return <img src={src} alt={att.name} className={className} loading="lazy" />;
}

const MessageRow = memo(function MessageRow({ msg, avatarUrl, canRegenerate, canEdit, messageIndex, onRegenerate, onEdit, onMessageFormSubmit }: { msg: ChatMsg; avatarUrl?: string; canRegenerate: boolean; canEdit: boolean; messageIndex: number; onRegenerate: () => void; onEdit: (index: number, text: string) => void; onMessageFormSubmit: (index: number, prompt: string) => void }) {
  const [copied, setCopied] = useState(false);
  const [shareUrl, setShareUrl] = useState("");
  const [shareToken, setShareToken] = useState("");
  const [shareBusy, setShareBusy] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(msg.content);
  const [preview, setPreview] = useState<ImageAtt | null>(null);
  const [speechState, setSpeechState] = useState<"idle" | "speaking" | "paused">("idle");
  const [animateMark] = useState(() => msg.role === "assistant" && !!msg.pending && Math.random() < 0.4);
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);

  const messageForm = extractMessageForm(msg.content);
  const showThanksShare = msg.role === "assistant" && !msg.pending && !msg.error && isGratitudeReply(msg.content);
  const shareBrightWithFriends = () => {
    const shareMessage = `¡Hola! 👋 Te comparto Bright, la IA de POWERFUL AI. Puedes conversar, aprender y crear cosas con ella. Pensé que te podría gustar. ¡Pruébala! 🤖❤️\n\n${window.location.origin}`;
    const whatsappUrl = `https://api.whatsapp.com/send?text=${encodeURIComponent(shareMessage)}`;
    // Navigate in the current tab so mobile browsers do not block it as a popup.
    window.location.href = whatsappUrl;
  };

  useEffect(() => () => {
    if (utteranceRef.current) {
      window.speechSynthesis?.cancel();
      utteranceRef.current = null;
    }
  }, []);

  const speak = () => {
    if (!("speechSynthesis" in window)) {
      toast.error("Tu navegador no admite lectura de voz.");
      return;
    }
    if (speechState === "speaking") {
      window.speechSynthesis.pause();
      setSpeechState("paused");
      return;
    }
    if (speechState === "paused") {
      window.speechSynthesis.resume();
      setSpeechState("speaking");
      return;
    }

    const plainText = cleanCitations(msg.content)
      .replace(/`{3}[\s\S]*?`{3}/g, " ")
      .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
      .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
      .replace(/[#*_~>`|]/g, " ")
      // Emojis stay visible in the chat but are omitted from browser speech.
      .replace(/[\p{Extended_Pictographic}\uFE0F\u200D\u{1F1E6}-\u{1F1FF}]/gu, " ")
      .replace(/[#*0-9]\uFE0F?\u20E3/gu, " ")
      .replace(/\s+/g, " ")
      .trim();
    if (!plainText) return;

    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(plainText);
    const availableVoices = window.speechSynthesis.getVoices();
    const spanishVoice = chooseSpanishVoice(availableVoices);
    utterance.voice = spanishVoice ?? null;
    utterance.lang = spanishVoice?.lang ?? "es-PE";
    utterance.pitch = 0.82;
    utterance.rate = 0.88;
    utterance.onend = () => {
      if (utteranceRef.current === utterance) {
        utteranceRef.current = null;
        setSpeechState("idle");
      }
    };
    utterance.onerror = () => {
      if (utteranceRef.current === utterance) {
        utteranceRef.current = null;
        setSpeechState("idle");
      }
    };
    utteranceRef.current = utterance;
    setSpeechState("speaking");
    window.speechSynthesis.speak(utterance);
  };

  const stopSpeaking = () => {
    window.speechSynthesis?.cancel();
    utteranceRef.current = null;
    setSpeechState("idle");
  };

  const createShareLink = async () => {
    if (!msg.content.trim() || shareBusy) return;
    setShareBusy(true);
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData.session?.access_token;
      if (!token) throw new Error("Inicia sesión para compartir esta respuesta.");
      const response = await fetch("/api/shared-response", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ action: "create", content: cleanCitations(msg.content).slice(0, 50000) }),
      });
      const result = await response.json();
      if (!response.ok || !result.token) throw new Error(result.message || "No se pudo crear el enlace.");
      setShareToken(result.token);
      setShareUrl(`${window.location.origin}/share/${result.token}`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "No se pudo crear el enlace.");
    } finally { setShareBusy(false); }
  };

  const revokeShareLink = async () => {
    if (!shareToken) return;
    setShareBusy(true);
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData.session?.access_token;
      if (!token) throw new Error("Inicia sesión para revocar el enlace.");
      const response = await fetch("/api/shared-response", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ action: "revoke", token: shareToken }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || "No se pudo revocar el enlace.");
      setShareUrl("");
      setShareToken("");
      toast.success("Enlace revocado.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "No se pudo revocar el enlace.");
    } finally { setShareBusy(false); }
  };

  const copy = () => {
    navigator.clipboard.writeText(cleanCitations(msg.content));
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  if (msg.role === "user") {
    const images = msg.attachments.filter((a): a is ImageAtt => a.kind === "image");
    const docs = msg.attachments.filter((a) => a.kind === "doc" || a.kind === "video");
    return (
      <div className="group flex flex-col items-end gap-1.5">
        <Avatar className="h-7 w-7 border border-border shadow-sm" aria-label="Foto de perfil de tu cuenta">
          {avatarUrl && <AvatarImage src={avatarUrl} alt="" referrerPolicy="no-referrer" />}
          <AvatarFallback className="bg-muted text-muted-foreground"><UserRound className="h-4 w-4" /></AvatarFallback>
        </Avatar>
        {images.length > 0 && (
          <div className="flex flex-wrap justify-end gap-2">
            {images.map((a, i) => (
              <button key={i} onClick={() => setPreview(a)} aria-label={`Ver ${a.name}`}>
                <AttImage att={a} className="h-32 w-32 rounded-xl border object-cover sm:h-40 sm:w-40" />
              </button>
            ))}
          </div>
        )}
        {docs.length > 0 && <div className="flex flex-wrap justify-end gap-2">{docs.map((a, i) => <AttachmentChip key={i} att={a} />)}</div>}
        {editing ? (
          <div className="w-full max-w-[85%] rounded-2xl border bg-card p-2">
            <Textarea value={draft} onChange={(e) => setDraft(e.target.value)} rows={3} autoFocus className="resize-none border-0 shadow-none focus-visible:ring-0" />
            <div className="mt-2 flex justify-end gap-2">
              <Button size="sm" variant="ghost" onClick={() => { setEditing(false); setDraft(msg.content); }}>Cancelar</Button>
              <Button size="sm" variant="brand" disabled={!draft.trim()} onClick={() => { setEditing(false); onEdit(messageIndex, draft); }}>Enviar</Button>
            </div>
          </div>
        ) : (
          msg.content && <div className="max-w-[85%] whitespace-pre-wrap break-words rounded-2xl rounded-br-md bg-primary px-4 py-3 text-base text-primary-foreground">{msg.content}</div>
        )}
        {!editing && (
          <div className="flex gap-0.5 opacity-100 transition sm:opacity-0 sm:group-hover:opacity-100">
            <IconBtn label={copied ? "Copiado" : "Copiar"} onClick={copy}>{copied ? <Check /> : <Copy />}</IconBtn>
            {canEdit && <IconBtn label="Editar mensaje" onClick={() => { setDraft(msg.content); setEditing(true); }}><Pencil /></IconBtn>}
          </div>
        )}
        <Dialog open={!!preview} onOpenChange={(o) => !o && setPreview(null)}>
          <DialogContent className="max-w-3xl p-2">
            <DialogHeader className="sr-only"><DialogTitle>{preview?.name}</DialogTitle></DialogHeader>
            {preview && <AttImage att={preview} className="max-h-[80dvh] w-full rounded-lg object-contain" />}
          </DialogContent>
        </Dialog>
      </div>
    );
  }

  const waiting = msg.pending && !msg.content;
  const hasThought = !!(msg.reasoning || msg.steps?.length);
  return (
    <div className="group flex gap-3">
      <div className={cn("mt-0.5 h-8 w-8 shrink-0", animateMark && "bright-mark-arrive")}><LogoMark className="h-8 w-8" /></div>
      <div className="min-w-0 flex-1">
        {hasThought && (
          <ReasoningPanel reasoning={msg.reasoning ?? ""} steps={msg.steps ?? []} thinking={!!waiting} thoughtMs={msg.thoughtMs ?? null} />
        )}
        {waiting && hasThought ? null : waiting ? (
          <p className="flex items-center gap-2 py-1 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin text-neon" />
            <span className="shimmer-text">{statusLabel(msg.status ?? "connecting", { detail: msg.statusDetail })}</span>
          </p>
        ) : (
          <div className="text-[17px] leading-relaxed">
            <Markdown sources={msg.sources}>{cleanCitations(messageForm.content)}</Markdown>
            {messageForm.form && !msg.pending && <MessageFormCard spec={messageForm.form} onSubmit={(prompt) => onMessageFormSubmit(messageIndex, prompt)} />}
            {msg.music && <MusicCard spec={msg.music} />}
            {msg.pending && msg.status && msg.status !== "generating" && (
              <p className="mt-1 flex items-center gap-2 text-xs text-muted-foreground"><Loader2 className="h-3 w-3 animate-spin" /> {statusLabel(msg.status, { detail: msg.statusDetail })}</p>
            )}
          </div>
        )}
        {showThanksShare && (
          <div className="mt-4 flex items-center gap-3 rounded-2xl border border-rose-500/25 bg-rose-500/5 p-3">
            <div className="relative grid h-12 w-12 shrink-0 place-items-center" aria-hidden="true">
              <LogoMark className="absolute h-10 w-10 opacity-20" />
              <span className="absolute bottom-1 h-3 w-0.5 rotate-[-28deg] rounded-full bg-rose-600" />
              <Heart className="relative z-10 h-9 w-9 fill-rose-600 text-rose-600 drop-shadow-sm" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold">Comparte Bright con tus patas</p>
              <p className="text-xs text-muted-foreground">Pásales la IA para que también la prueben.</p>
            </div>
            <Button size="sm" variant="outline" onClick={shareBrightWithFriends} className="shrink-0 gap-1.5 border-rose-500/30 hover:bg-rose-500/10">
              <Share2 className="h-4 w-4" /> Compartir
            </Button>
          </div>
        )}
        {msg.error && (
          <p className="mt-2 flex items-start gap-2 rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /> {msg.error}
            {msg.error.includes("plan") && <Link to="/plans" className="ml-auto shrink-0 font-semibold underline">Ver planes</Link>}
          </p>
        )}
        <Dialog open={!!shareUrl} onOpenChange={(open) => { if (!open) { setShareUrl(""); setShareToken(""); } }}>
          <DialogContent>
            <DialogHeader><DialogTitle>Enlace público creado</DialogTitle></DialogHeader>
            <p className="text-sm text-muted-foreground">Este enlace comparte únicamente esta respuesta. Caduca automáticamente en 30 días.</p>
            <div className="flex gap-2">
              <Input readOnly value={shareUrl} aria-label="Enlace público" />
              <Button variant="outline" size="icon" onClick={async () => { await navigator.clipboard.writeText(shareUrl); toast.success("Enlace copiado."); }} aria-label="Copiar enlace"><Copy className="h-4 w-4" /></Button>
            </div>
            <DialogFooter>
              <Button variant="destructive" disabled={shareBusy} onClick={revokeShareLink}>Revocar enlace</Button>
              <Button variant="brand" onClick={() => setShareUrl("")}>Cerrar</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
        {msg.sources.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {msg.sources.slice(0, 8).map((s) => (
              <a key={s.url} href={s.url} target="_blank" rel="noopener noreferrer nofollow" className="inline-flex max-w-[240px] items-center gap-1.5 rounded-full border bg-card px-2.5 py-1 text-xs text-muted-foreground hover:border-primary/50 hover:text-foreground">
                <ExternalLink className="h-3 w-3 shrink-0" />
                <span className="truncate">{s.title || new URL(s.url).hostname}</span>
              </a>
            ))}
          </div>
        )}
        {!msg.pending && msg.content && (
          <div className="mt-1.5 flex items-center gap-0.5">
            <IconBtn label={speechState === "speaking" ? "Pausar lectura" : speechState === "paused" ? "Continuar lectura" : "Leer respuesta en voz alta"} onClick={speak}>
              {speechState === "speaking" ? <Pause /> : speechState === "paused" ? <Play /> : <Volume2 />}
            </IconBtn>
            {speechState !== "idle" && <IconBtn label="Detener lectura" onClick={stopSpeaking}><Square /></IconBtn>}
            <IconBtn label={copied ? "Copiado" : "Copiar respuesta"} onClick={copy}>{copied ? <Check /> : <Copy />}</IconBtn>
            <IconBtn label="Compartir respuesta mediante enlace público" onClick={createShareLink}><Share2 /></IconBtn>
            {canRegenerate && <IconBtn label="Regenerar respuesta" onClick={onRegenerate}><RefreshCw /></IconBtn>}
            <span className="ml-2 font-mono text-[11px] text-muted-foreground">{BRAND_MODEL}</span>
          </div>
        )}
      </div>
    </div>
  );
});

function IconBtn({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button onClick={onClick} aria-label={label} title={label} className="grid h-7 w-7 place-items-center rounded-md text-muted-foreground transition hover:bg-accent hover:text-foreground [&_svg]:h-3.5 [&_svg]:w-3.5">
      {children}
    </button>
  );
}

function ChatSettings({ prefs, setPrefs }: { prefs: ReturnType<typeof usePrefs>[0]; setPrefs: ReturnType<typeof usePrefs>[1] }) {
  const [memoryOpen, setMemoryOpen] = useState(false);
  const { user } = useAuth();
  const memoryUserId = user && !(user as { is_anonymous?: boolean }).is_anonymous ? user.id : undefined;
  const {
    enabled: memoryEnabled,
    memories,
    loading: memoryLoading,
    saving: memorySaving,
    error: memoryError,
    setEnabled: updateMemoryEnabled,
    deleteMemory,
    deleteAll,
  } = useSmartMemory(memoryUserId);

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="sm" className="gap-1.5 text-muted-foreground" aria-label="Ajustes del chat">
          <SlidersHorizontal className="h-4 w-4" />
          <span className="hidden max-w-[140px] truncate text-xs sm:inline">{BRAND_MODEL}</span>
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 space-y-4">
        <div className="space-y-1">
          <p className="text-sm font-semibold">Ajustes</p>
        </div>
        <div className="space-y-2">
          <div className="flex items-center justify-between"><Label>Creatividad</Label><span className="font-mono text-xs text-muted-foreground">{prefs.temperature.toFixed(1)}</span></div>
          <Slider min={0} max={1.5} step={0.1} value={[prefs.temperature]} onValueChange={([v]) => setPrefs({ temperature: v ?? 0.7 })} />
          <div className="flex justify-between text-[11px] text-muted-foreground"><span>Precisa</span><span>Creativa</span></div>
        </div>
        <div className="space-y-1.5">
          <Label>Idioma de respuesta</Label>
          <Select value={prefs.language} onValueChange={(v) => setPrefs({ language: v })}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              {LANGUAGES.map((l) => <SelectItem key={l} value={l}>{l === "auto" ? "Automático" : l}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div className="flex items-center justify-between gap-3">
          <div>
            <Label htmlFor="ws">Búsqueda web real</Label>
            <p className="text-[11px] text-muted-foreground">Busca en internet y cita las fuentes.</p>
          </div>
          <Switch id="ws" checked={prefs.webSearch} onCheckedChange={(v) => setPrefs({ webSearch: v })} />
        </div>
        <div className="border-t pt-3">
          <Label htmlFor="custom-instructions">Instrucciones</Label>
          <p className="mt-1 text-[11px] text-muted-foreground">Dale instrucciones a PowerfulAI para mejorarlo</p>
          <Textarea
            id="custom-instructions"
            value={prefs.instructions}
            onChange={(e) => setPrefs({ instructions: e.target.value.slice(0, 4000) })}
            placeholder="Escribe lo que quieres que la IA recuerde y tenga en cuenta…"
            rows={4}
            maxLength={4000}
            className="mt-2 resize-y text-sm"
          />
          <p className="mt-1 text-[10px] text-muted-foreground">Se guardan en este navegador y se aplican a tus próximos mensajes.</p>
        </div>
        <div className="flex items-center justify-between gap-3 border-t pt-3">
          <div className="min-w-0">
            <Label htmlFor="chat-memory">Memoria inteligente</Label>
            <p className="text-[11px] text-muted-foreground">{memoryLoading ? "Comprobando memoria…" : memoryEnabled ? "Bright puede usar tus recuerdos." : "Permite que Bright recuerde detalles útiles."}</p>
          </div>
          {memoryLoading ? <Loader2 className="h-5 w-5 animate-spin text-primary" /> : (
            <Switch id="chat-memory" checked={memoryEnabled} disabled={memorySaving || !memoryUserId} onCheckedChange={(value) => void updateMemoryEnabled(value)} />
          )}
        </div>
        <Button variant="ghost" size="sm" className="w-full justify-start" onClick={() => setMemoryOpen(true)}>Administrar recuerdos ({memories.length})</Button>
        {memoryError && <p role="alert" className="text-xs text-destructive">{memoryError}</p>}
        <Dialog open={memoryOpen} onOpenChange={setMemoryOpen}>
          <DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-lg">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2"><Brain className="h-5 w-5 text-primary" /> Memoria inteligente</DialogTitle>
            </DialogHeader>
            <div className="flex items-center justify-between gap-3 rounded-xl border p-3">
              <div className="min-w-0">
                <p className="text-sm font-medium">Activar memoria inteligente</p>
                <p className="text-xs text-muted-foreground">{memoryEnabled ? "La memoria está activada" : "Desactivada"}</p>
              </div>
              <span className="text-xs text-muted-foreground">{memoryEnabled ? "Activada" : "Desactivada"}</span>
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div><p className="text-sm font-semibold">Tus recuerdos</p><p className="text-xs text-muted-foreground">Puedes eliminar cualquier recuerdo.</p></div>
                <Button size="sm" variant="outline" disabled={memorySaving || memoryLoading || memories.length === 0} onClick={() => {
                  if (window.confirm("¿Borrar todos tus recuerdos? Esta acción no se puede deshacer.")) void deleteAll();
                }}><Trash2 className="mr-1.5 h-4 w-4" /> Borrar todos</Button>
              </div>
              {memoryLoading ? <div className="flex items-center gap-2 py-6 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Cargando recuerdos…</div> : memories.length ? (
                <ul className="divide-y divide-border rounded-lg border px-3">
                  {memories.map((memory) => <li key={memory.id} className="flex items-start gap-2 py-3">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                    <p className="min-w-0 flex-1 text-sm">{memory.content}</p>
                    <Button variant="ghost" size="icon" className="h-8 w-8 shrink-0" disabled={memorySaving} onClick={() => void deleteMemory(memory.id)} aria-label="Borrar recuerdo"><Trash2 className="h-4 w-4" /></Button>
                  </li>)}
                </ul>
              ) : <p className="rounded-lg border py-6 text-center text-sm text-muted-foreground">Todavía no hay recuerdos guardados.</p>}
            </div>
            {memoryError && <p role="alert" className="text-sm text-destructive">{memoryError}</p>}
            <p className="text-xs text-muted-foreground">Solo se guardan preferencias y detalles útiles no sensibles en este navegador. Al desactivar la memoria, los recuerdos existentes se conservan, pero no se usan.</p>
          </DialogContent>
        </Dialog>
      </PopoverContent>
    </Popover>
  );
}

function ConversationList({ convos, loading, activeId, onNew, onPick, onChanged, onDeleted }: { convos: Convo[]; loading: boolean; activeId?: string | undefined; onNew: () => void; onPick: () => void; onChanged: () => void; onDeleted: (id: string) => void }) {
  const [q, setQ] = useState("");
  const [renaming, setRenaming] = useState<Convo | null>(null);
  const [title, setTitle] = useState("");
  const [deleting, setDeleting] = useState<Convo | null>(null);
  const filtered = useMemo(() => convos.filter((c) => c.title.toLowerCase().includes(q.trim().toLowerCase())), [convos, q]);

  const rename = async () => {
    if (!renaming || !title.trim()) return;
    const { error } = await supabase.from("conversations").update({ title: title.trim().slice(0, 120) }).eq("id", renaming.id);
    if (error) toast.error("No se pudo renombrar.");
    else toast.success("Conversación renombrada");
    setRenaming(null);
    onChanged();
  };
  const togglePin = async (c: Convo) => {
    const { error } = await supabase.from("conversations").update({ pinned: !c.pinned }).eq("id", c.id);
    if (error) toast.error("No se pudo actualizar.");
    onChanged();
  };
  const remove = async () => {
    if (!deleting) return;
    const id = deleting.id;
    await supabase.from("messages").delete().eq("conversation_id", id);
    const { error } = await supabase.from("conversations").delete().eq("id", id);
    if (error) toast.error("No se pudo eliminar.");
    else toast.success("Conversación eliminada");
    setDeleting(null);
    onChanged();
    onDeleted(id);
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="space-y-2 p-3">
        <Button variant="brand" className="w-full justify-start gap-2" onClick={onNew}><MessageSquarePlus className="h-4 w-4" /> Nuevo chat</Button>
        <div className="relative">
          <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar chats…" className="h-9 pl-8 text-sm" aria-label="Buscar chats" />
        </div>
      </div>
      <nav className="flex-1 overflow-y-auto px-2 pb-3">
        {loading ? (
          Array.from({ length: 6 }).map((_, i) => <div key={i} className="mx-1 my-1.5 h-8 animate-pulse rounded-lg bg-muted" />)
        ) : filtered.length === 0 ? (
          <p className="px-3 py-6 text-center text-xs text-muted-foreground">{q ? "Sin resultados." : "Aún no tienes conversaciones."}</p>
        ) : (
          filtered.map((c) => (
            <div key={c.id} className={cn("group flex items-center rounded-lg pr-1 hover:bg-accent", c.id === activeId && "bg-accent")}>
              <Link to="/chat/$threadId" params={{ threadId: c.id }} onClick={onPick} className="flex min-w-0 flex-1 items-center gap-2 px-2.5 py-2 text-sm">
                {c.pinned && <Pin className="h-3 w-3 shrink-0 text-neon" />}
                <span className="truncate">{c.title}</span>
              </Link>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button className="grid h-7 w-7 shrink-0 place-items-center rounded-md text-muted-foreground opacity-100 hover:bg-background/60 sm:opacity-0 sm:group-hover:opacity-100 data-[state=open]:opacity-100" aria-label={`Opciones de ${c.title}`}>
                    <MoreHorizontal className="h-4 w-4" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onClick={() => { setTitle(c.title); setRenaming(c); }}><Pencil className="mr-2 h-4 w-4" />Renombrar</DropdownMenuItem>
                  <DropdownMenuItem onClick={() => togglePin(c)}>{c.pinned ? <PinOff className="mr-2 h-4 w-4" /> : <Pin className="mr-2 h-4 w-4" />}{c.pinned ? "Desfijar" : "Fijar"}</DropdownMenuItem>
                  <DropdownMenuItem className="text-destructive focus:text-destructive" onClick={() => setDeleting(c)}><Trash2 className="mr-2 h-4 w-4" />Eliminar</DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          ))
        )}
      </nav>

      <Dialog open={!!renaming} onOpenChange={(o) => !o && setRenaming(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Renombrar conversación</DialogTitle></DialogHeader>
          <Input value={title} onChange={(e) => setTitle(e.target.value)} onKeyDown={(e) => e.key === "Enter" && rename()} autoFocus maxLength={120} />
          <DialogFooter>
            <Button variant="ghost" onClick={() => setRenaming(null)}>Cancelar</Button>
            <Button variant="brand" onClick={rename} disabled={!title.trim()}>Guardar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <AlertDialog open={!!deleting} onOpenChange={(o) => !o && setDeleting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Eliminar esta conversación?</AlertDialogTitle>
            <AlertDialogDescription>“{deleting?.title}” y todos sus mensajes se borrarán para siempre.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={remove} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">Eliminar</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
