import { useEffect, useState, type FormEvent } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, Bot, CheckCircle2, Copy, Send, Share2, TerminalSquare } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

type ChatMessage = { id: number; role: "user" | "assistant"; content: string };

export const Route = createFileRoute("/test-bot")({
  head: () => ({
    meta: [
      { title: "TestPower — POWERFUL AI" },
      { name: "description", content: "Sesión aislada de IA para pruebas en Linux." },
      { property: "og:title", content: "TestPower — POWERFUL AI" },
      { property: "og:description", content: "Sesión aislada de IA para pruebas en Linux." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: TestBotPage,
});

function detectLinux() {
  const nav = navigator as Navigator & { userAgentData?: { platform?: string } };
  const platform = nav.userAgentData?.platform || navigator.platform || "";
  const ua = navigator.userAgent || "";
  return /^Linux/i.test(platform) && !/Android|CrOS/i.test(ua);
}

function TestBotPage() {
  const navigate = useNavigate();
  const [linux, setLinux] = useState<boolean | null>(null);
  const [sessionId, setSessionId] = useState(() => {
    try { return sessionStorage.getItem("bright-test-bot-session") || ""; } catch { return ""; }
  });
  const [started, setStarted] = useState(() => {
    try { return Boolean(sessionStorage.getItem("bright-test-bot-session")); } catch { return false; }
  });
  const [startError, setStartError] = useState("");
  const [botName, setBotName] = useState("TestPower");
  const [purpose, setPurpose] = useState("");
  const [instructions, setInstructions] = useState("");
  const [acceptBot, setAcceptBot] = useState(false);
  const [acceptLinux, setAcceptLinux] = useState(false);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [credits, setCredits] = useState(100000);
  const [activeModel, setActiveModel] = useState("");
  const [responseStatus, setResponseStatus] = useState("Preparando respuesta…");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [shareBusyId, setShareBusyId] = useState<number | null>(null);
  const [shareUrls, setShareUrls] = useState<Record<number, string>>({});
  const [publicShare, setPublicShare] = useState<{ loading: boolean; content: string; missing: boolean } | null>(null);

  useEffect(() => {
    setLinux(detectLinux());
    const token = new URLSearchParams(window.location.search).get("share");
    if (!token) return;
    let active = true;
    setPublicShare({ loading: true, content: "", missing: false });
    fetch("https://ffftgelnpqvurqymckhf.supabase.co/functions/v1/test-bot", {
      method: "POST", credentials: "omit", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "get_share", token }),
    }).then(async (response) => {
      const result = await response.json().catch(() => ({})) as { content?: string };
      if (!active) return;
      setPublicShare(response.ok && typeof result.content === "string" ? { loading: false, content: result.content, missing: false } : { loading: false, content: "", missing: true });
    }).catch(() => { if (active) setPublicShare({ loading: false, content: "", missing: true }); });
    return () => { active = false; };
  }, []);

  const shareMessage = async (message: ChatMessage) => {
    if (!sessionId || !message.content.trim() || shareBusyId !== null) return;
    setShareBusyId(message.id);
    try {
      const response = await fetch("https://ffftgelnpqvurqymckhf.supabase.co/functions/v1/test-bot", {
        method: "POST", credentials: "omit", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "create_share", session_id: sessionId, content: message.content }),
      });
      const result = await response.json().catch(() => ({})) as { token?: string; message?: string; code?: string };
      if (!response.ok || !result.token) throw new Error(`${result.message || "No se pudo crear el enlace."} [${result.code || response.status}]`);
      const url = `${window.location.origin}/test-bot?share=${encodeURIComponent(result.token)}`;
      setShareUrls((current) => ({ ...current, [message.id]: url }));
      try { await navigator.clipboard.writeText(url); } catch { /* URL remains visible for manual copy */ }
    } catch (error) {
      const detail = error instanceof Error ? error.message : "Error desconocido";
      window.alert(`No se pudo compartir la respuesta: ${detail}`);
    } finally { setShareBusyId(null); }
  };

  const startTest = async (event: FormEvent) => {
    event.preventDefault();
    if (!linux || !acceptBot || !acceptLinux || !purpose.trim() || busy) return;
    setBusy(true);
    setStartError("");
    try {
      const response = await fetch("https://ffftgelnpqvurqymckhf.supabase.co/functions/v1/test-bot", {
        method: "POST",
        credentials: "omit",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "start", acceptBot: true, acceptLinux: true, purpose: purpose.trim(), instructions }),
      });
      const result = await response.json() as { ok?: boolean; credits?: number; sessionId?: string; message?: string };
      if (!response.ok || !result.ok || !result.sessionId) throw new Error(result.message || "No se pudo iniciar Test Bot.");
      setSessionId(result.sessionId);
      try { sessionStorage.setItem("bright-test-bot-session", result.sessionId); } catch {
        // Keep the session in React state if browser storage is unavailable.
      }
      setCredits(result.credits ?? 100000);
      setMessages([{ id: 1, role: "assistant", content: `¡Hola! Soy ${botName.trim() || "TestPower"}. ¿Necesitas algo? 👌` }]);
      setStarted(true);
    } catch (error) {
      setStartError(error instanceof Error ? error.message : "No se pudo iniciar la sesión.");
    } finally {
      setBusy(false);
    }
  };

  const sendMessage = async (event: FormEvent) => {
    event.preventDefault();
    const text = draft.trim();
    if (!text || busy || credits <= 0) return;
    const next = [...messages, { id: Date.now(), role: "user" as const, content: text }];
    setMessages(next);
    setDraft("");
    setBusy(true);
    const assistantId = Date.now() + 1;
    setMessages([...next, { id: assistantId, role: "assistant", content: "" }]);
    try {
      let response: Response;
      while (true) {
        try {
          const attempt = await fetch("https://ffftgelnpqvurqymckhf.supabase.co/functions/v1/test-bot", {
            method: "POST",
            credentials: "omit",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({ action: "chat", session_id: sessionId || (() => { try { return sessionStorage.getItem("bright-test-bot-session") || ""; } catch { return ""; } })(), messages: next.map(({ role, content }) => ({ role, content })) }),
          });
          if (!attempt.ok) {
            const failure = await attempt.json().catch(() => ({})) as { message?: string };
            throw new Error(failure.message || "El servicio de Test Bot no está disponible.");
          }
          if (attempt.body) {
            response = attempt;
            break;
          }
        } catch (error) {
          if (error instanceof Error && error.message !== "Failed to fetch" && error.message !== "NetworkError when attempting to fetch resource.") throw error;
          setResponseStatus("Razonando… buscando disponibilidad de otro modelo.");
          await new Promise((resolve) => setTimeout(resolve, 30000));
        }
      }
      if (!response.body) throw new Error("El servicio no devolvió una respuesta.");
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        let index: number;
        while ((index = buffer.indexOf("\n")) >= 0) {
          const line = buffer.slice(0, index).trim();
          buffer = buffer.slice(index + 1);
          if (!line) continue;
          const item = JSON.parse(line) as { type?: string; text?: string; remaining?: number | null; model?: string; state?: string; retryIn?: number };
          if (item.type === "model" && item.model) {
            setActiveModel(item.model);
          } else if (item.type === "status") {
            setResponseStatus(item.state === "waiting" ? "Razonando… esperando que se libere un modelo." : item.state === "switching" ? "Razonando… cambiando a otro modelo disponible." : "Analizando tu mensaje…");
          } else if (item.type === "delta" && item.text) {
            setResponseStatus("Redactando respuesta…");
            setMessages((current) => current.map((message) => message.id === assistantId ? { ...message, content: message.content + item.text } : message));
          } else if (item.type === "credits") {
            if (typeof item.remaining === "number") setCredits(item.remaining);
            if (item.model) setActiveModel(item.model);
          }
        }
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : "No se pudo completar la solicitud.";
      setMessages((current) => current.map((item) => item.id === assistantId ? { ...item, content: message } : item));
      setResponseStatus("Revisa la configuración del servicio.");
    } finally {
      setBusy(false);
    }
  };

  if (publicShare) {
    return (
      <main className="mx-auto min-h-[calc(100dvh-3.5rem)] w-full max-w-3xl px-4 py-10">
        <div className="glass rounded-3xl border border-border p-6 sm:p-8">
          <div className="mb-5 flex items-center justify-between gap-3"><div className="flex items-center gap-2 font-semibold"><Bot className="h-5 w-5" /> TestPower</div><Button variant="outline" size="sm" onClick={() => void navigator.clipboard.writeText(window.location.href)}><Copy className="mr-2 h-4 w-4" /> Copiar enlace</Button></div>
          {publicShare.loading ? <p className="py-10 text-center text-sm text-muted-foreground">Cargando respuesta…</p> : publicShare.missing ? <div className="py-10 text-center"><h1 className="text-lg font-semibold">Este enlace no está disponible</h1><p className="mt-2 text-sm text-muted-foreground">Puede haber caducado o haber sido revocado.</p></div> : <><p className="mb-4 text-xs text-muted-foreground">Respuesta compartida públicamente</p><p className="whitespace-pre-wrap break-words text-sm leading-7">{publicShare.content}</p></>}
          <Button asChild variant="ghost" className="mt-6"><Link to="/test-bot"><ArrowLeft className="mr-2 h-4 w-4" /> Ir a TestPower</Link></Button>
        </div>
      </main>
    );
  }

  if (linux === null) {
    return <div className="grid min-h-[calc(100dvh-3.5rem)] place-items-center text-sm text-muted-foreground">Comprobando sistema…</div>;
  }

  if (!linux) {
    return (
      <div className="grid min-h-[calc(100dvh-3.5rem)] place-items-center px-4">
        <div className="glass max-w-md rounded-2xl p-7 text-center">
          <TerminalSquare className="mx-auto h-10 w-10 text-muted-foreground" />
          <h1 className="mt-4 text-xl font-bold">Test Bot solo está disponible en Linux</h1>
          <p className="mt-2 text-sm text-muted-foreground">No se detectó un entorno Linux compatible en este navegador.</p>
          <Button asChild variant="outline" className="mt-5"><Link to="/auth"><ArrowLeft className="mr-2 h-4 w-4" /> Volver al inicio de sesión</Link></Button>
        </div>
      </div>
    );
  }

  return (
    <div className="relative min-h-[calc(100dvh-3.5rem)] overflow-hidden px-4 py-8">
      <div className="absolute inset-0 bg-hero" />
      <div className="relative mx-auto flex min-h-[calc(100dvh-7.5rem)] w-full max-w-3xl flex-col">
        <div className="mb-5 flex items-center justify-between gap-3">
          <Button variant="ghost" size="sm" onClick={() => navigate({ to: "/auth" })}><ArrowLeft className="mr-2 h-4 w-4" /> Inicio de sesión</Button>
          <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-500">Linux detectado</span>
        </div>

        {!started ? (
          <form onSubmit={startTest} className="glass glow-border m-auto w-full max-w-xl rounded-3xl p-6 sm:p-8">
            <div className="text-center">
              <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-brand/15"><Bot className="h-7 w-7 text-neon" /></div>
              <h1 className="mt-4 text-2xl font-bold">Configurar TestPower</h1>
              <p className="mt-2 text-sm text-muted-foreground">Inicia una sesión de IA real con un saldo independiente de 100.000 créditos de prueba.</p>
            </div>
            <div className="mt-6 grid gap-4">
              <div className="grid gap-1.5">
                <label htmlFor="test-name" className="text-sm font-medium">Nombre del perfil de prueba</label>
                <Input id="test-name" value={botName} onChange={(e) => setBotName(e.target.value)} maxLength={32} placeholder="TestPower" />
              </div>
              <div className="grid gap-1.5">
                <label htmlFor="test-purpose" className="text-sm font-medium">¿Qué quieres probar?</label>
                <Input id="test-purpose" value={purpose} onChange={(e) => setPurpose(e.target.value)} maxLength={500} required placeholder="Ej. probar el chat y sus controles" />
              </div>
              <div className="grid gap-1.5">
                <label htmlFor="test-instructions" className="text-sm font-medium">Instrucciones adicionales</label>
                <Textarea id="test-instructions" value={instructions} onChange={(e) => setInstructions(e.target.value)} maxLength={2000} rows={3} placeholder="Instrucciones para esta sesión (opcional)." />
              </div>
            </div>
            <div className="mt-5 grid gap-3 rounded-xl border border-border bg-background/50 p-4">
              <label className="flex cursor-pointer items-start gap-3 text-sm">
                <input type="checkbox" checked={acceptBot} onChange={(e) => setAcceptBot(e.target.checked)} className="mt-0.5 h-4 w-4 accent-primary" />
                <span>Acepto que esta es una sesión de bot de prueba.</span>
              </label>
              <label className="flex cursor-pointer items-start gap-3 text-sm">
                <input type="checkbox" checked={acceptLinux} onChange={(e) => setAcceptLinux(e.target.checked)} className="mt-0.5 h-4 w-4 accent-primary" />
                <span>Confirmo que estoy usando Linux. La web también detectó Linux en este navegador.</span>
              </label>
            </div>
            {startError && <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">{startError}</p>}
            <Button type="submit" variant="brand" className="mt-5 h-11 w-full" disabled={!purpose.trim() || !acceptBot || !acceptLinux || busy}>
              <Bot className="mr-2 h-4 w-4" /> {busy ? "Preparando sesión…" : "Entrar como TestPower"}
            </Button>
            <p className="mt-3 text-center text-xs text-muted-foreground">Perfil temporal aislado. No accede a cuentas ni conversaciones de otros usuarios.</p>
          </form>
        ) : (
          <section className="glass glow-border flex min-h-[70vh] flex-1 flex-col overflow-hidden rounded-3xl">
            <header className="flex flex-wrap items-center gap-3 border-b border-border p-4">
              <div className="grid h-11 w-11 place-items-center rounded-xl bg-brand/15"><Bot className="h-6 w-6 text-neon" /></div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 font-semibold"><span>{botName.trim() || "TestPower"}</span><span className="rounded-md border border-emerald-500/30 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-500">TEST</span></div>
              </div>
              <div className="flex items-center gap-1 text-xs font-semibold tabular-nums text-emerald-500"><CheckCircle2 className="h-4 w-4" /> {credits.toLocaleString("es-PE")} créditos</div>
            </header>
            <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-6">
              {messages.map((message) => (
                <div key={message.id} className={`flex ${message.role === "user" ? "justify-end" : "justify-start"}`}>
                  <div className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm ${message.role === "user" ? "bg-primary text-primary-foreground" : "border border-border bg-background/70"}`}>
                    {message.role === "assistant" && <div className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-neon"><Bot className="h-3.5 w-3.5" /> {botName.trim() || "TestPower"}</div>}
                    <p className="whitespace-pre-wrap">{message.content || (busy && message.role === "assistant" ? responseStatus : "")}</p>
                    {message.role === "assistant" && message.content.trim() && <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-border/60 pt-2"><Button type="button" variant="ghost" size="sm" className="h-8 px-2 text-xs" onClick={() => void shareMessage(message)} disabled={shareBusyId !== null}>{shareBusyId === message.id ? "Creando enlace…" : <><Share2 className="mr-1.5 h-3.5 w-3.5" /> Compartir</>}</Button>{shareUrls[message.id] && <><span className="max-w-48 truncate text-[11px] text-muted-foreground">{shareUrls[message.id]}</span><Button type="button" variant="ghost" size="sm" className="h-8 px-2 text-xs" onClick={() => void navigator.clipboard.writeText(shareUrls[message.id] ?? "")}><Copy className="mr-1 h-3.5 w-3.5" /> Copiar</Button></>}</div>}
                  </div>
                </div>
              ))}
            </div>
            <form onSubmit={sendMessage} className="border-t border-border p-3 sm:p-4">
              <div className="flex items-end gap-2">
                <Textarea value={draft} onChange={(e) => setDraft(e.target.value)} rows={2} maxLength={30000} placeholder={credits > 0 ? "Escribe un mensaje…" : "Saldo de prueba agotado"} className="max-h-32 min-h-12 resize-y" disabled={busy || credits <= 0} />
                <Button type="submit" variant="brand" size="icon" aria-label="Enviar mensaje" disabled={!draft.trim() || busy || credits <= 0}><Send className="h-4 w-4" /></Button>
              </div>
              <p className="mt-2 text-center text-[11px] text-muted-foreground">{busy ? responseStatus : "Selección automática de modelos. Si todos alcanzan su cuota, la IA esperará y reintentará sin mostrar errores técnicos."}</p>
            </form>
          </section>
        )}
      </div>
    </div>
  );
}
