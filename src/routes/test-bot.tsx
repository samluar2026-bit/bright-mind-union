import { useEffect, useState, type FormEvent } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, Bot, CheckCircle2, Send, TerminalSquare } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

type ChatMessage = { id: number; role: "user" | "assistant"; content: string };

export const Route = createFileRoute("/test-bot")({
  head: () => ({
    meta: [
      { title: "Test Bot — POWERFUL AI" },
      { name: "description", content: "Sesión aislada de IA para pruebas en Linux." },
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
  const [botName, setBotName] = useState("Test");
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

  useEffect(() => {
    setLinux(detectLinux());
  }, []);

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
      setMessages([{ id: 1, role: "assistant", content: `Sesión de IA iniciada. Soy ${botName.trim() || "Test"}, conectado a los modelos de POWERFUL AI. Tienes 100.000 créditos internos de prueba. El consumo depende del modelo y de los tokens utilizados.` }]);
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
              "x-test-session": sessionId || (() => { try { return sessionStorage.getItem("bright-test-bot-session") || ""; } catch { return ""; } })(),
            },
            body: JSON.stringify({ action: "chat", messages: next.map(({ role, content }) => ({ role, content })) }),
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
          setResponseStatus("Preparado para responder. Esperando disponibilidad…");
          await new Promise((resolve) => setTimeout(resolve, 30000));
        }
      }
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
            setResponseStatus(item.state === "waiting" ? "Preparado para responder. Esperando disponibilidad…" : item.state === "switching" ? "Buscando otro modelo disponible…" : "Preparando respuesta…");
          } else if (item.type === "delta" && item.text) {
            setResponseStatus("Generando respuesta…");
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
              <h1 className="mt-4 text-2xl font-bold">Configurar Test Bot</h1>
              <p className="mt-2 text-sm text-muted-foreground">Inicia una sesión de IA real con un saldo independiente de 100.000 créditos de prueba.</p>
            </div>
            <div className="mt-6 grid gap-4">
              <div className="grid gap-1.5">
                <label htmlFor="test-name" className="text-sm font-medium">Nombre del perfil de prueba</label>
                <Input id="test-name" value={botName} onChange={(e) => setBotName(e.target.value)} maxLength={32} placeholder="Test" />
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
              <Bot className="mr-2 h-4 w-4" /> {busy ? "Preparando sesión…" : "Entrar como Test"}
            </Button>
            <p className="mt-3 text-center text-xs text-muted-foreground">Perfil temporal aislado. No accede a cuentas ni conversaciones de otros usuarios.</p>
          </form>
        ) : (
          <section className="glass glow-border flex min-h-[70vh] flex-1 flex-col overflow-hidden rounded-3xl">
            <header className="flex flex-wrap items-center gap-3 border-b border-border p-4">
              <div className="grid h-11 w-11 place-items-center rounded-xl bg-brand/15"><Bot className="h-6 w-6 text-neon" /></div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 font-semibold"><span>{botName.trim() || "Test"}</span><span className="rounded-md border border-emerald-500/30 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-500">TEST</span></div>
                <p className="text-xs text-muted-foreground">{activeModel ? "Modelo automático: " + activeModel : "POWERFUL AI · Selección automática de modelo"}</p>
              </div>
              <div className="flex items-center gap-1 text-xs font-semibold tabular-nums text-emerald-500"><CheckCircle2 className="h-4 w-4" /> {credits.toLocaleString("es-PE")} créditos</div>
            </header>
            <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-6">
              {messages.map((message) => (
                <div key={message.id} className={`flex ${message.role === "user" ? "justify-end" : "justify-start"}`}>
                  <div className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm ${message.role === "user" ? "bg-primary text-primary-foreground" : "border border-border bg-background/70"}`}>
                    {message.role === "assistant" && <div className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-neon"><Bot className="h-3.5 w-3.5" /> {botName.trim() || "Test"}</div>}
                    <p className="whitespace-pre-wrap">{message.content || (busy && message.role === "assistant" ? responseStatus : "")}</p>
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
