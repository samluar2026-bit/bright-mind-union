import { useEffect, useState, type FormEvent } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, Bot, CheckCircle2, Send, TerminalSquare } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { LogoMark } from "@/components/brand/Logo";

type ChatMessage = { id: number; role: "user" | "bot"; text: string };

export const Route = createFileRoute("/test-bot")({
  head: () => ({
    meta: [
      { title: "Test Bot — POWERFUL AI" },
      { name: "description", content: "Entorno local de pruebas para bots en Linux." },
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
  const [started, setStarted] = useState(false);
  const [botName, setBotName] = useState("Test");
  const [purpose, setPurpose] = useState("");
  const [instructions, setInstructions] = useState("");
  const [acceptBot, setAcceptBot] = useState(false);
  const [acceptLinux, setAcceptLinux] = useState(false);
  const [draft, setDraft] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([
    { id: 1, role: "bot", text: "Hola. Soy Test Bot, un asistente de demostración local. Puedo mostrar el flujo del chat, pero no estoy conectado a un modelo de IA." },
  ]);

  useEffect(() => {
    setLinux(detectLinux());
  }, []);

  const startTest = (event: FormEvent) => {
    event.preventDefault();
    if (!linux || !acceptBot || !acceptLinux || !purpose.trim()) return;
    setStarted(true);
    setMessages([
      {
        id: 1,
        role: "bot",
        text: `Sesión de prueba iniciada para ${botName.trim() || "Test"}. Objetivo: ${purpose.trim()}. ${instructions.trim() ? `Instrucciones: ${instructions.trim()}. ` : ""}Este chat funciona localmente: no llama a proveedores, no guarda una cuenta y no consume créditos.`,
      },
    ]);
  };

  const sendMessage = (event: FormEvent) => {
    event.preventDefault();
    const text = draft.trim();
    if (!text) return;
    const nextId = messages.length + 1;
    const response = /hola|buenas|saludos/i.test(text)
      ? "¡Hola! Test Bot está activo en modo demostración local."
      : /cr[eé]dito|costo|consum/i.test(text)
        ? "Esta demostración no realiza llamadas a modelos ni consume créditos."
        : "Mensaje recibido. La interfaz de Test Bot funciona, pero las respuestas inteligentes están desactivadas para mantener esta prueba sin coste.";
    setMessages((current) => [
      ...current,
      { id: nextId, role: "user", text },
      { id: nextId + 1, role: "bot", text: response },
    ]);
    setDraft("");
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
              <p className="mt-2 text-sm text-muted-foreground">Prepara una sesión aislada para probar la interfaz sin consumir créditos.</p>
            </div>
            <div className="mt-6 grid gap-4">
              <div className="grid gap-1.5">
                <label htmlFor="test-name" className="text-sm font-medium">Nombre del perfil de prueba</label>
                <Input id="test-name" value={botName} onChange={(e) => setBotName(e.target.value)} maxLength={32} placeholder="Test" />
              </div>
              <div className="grid gap-1.5">
                <label htmlFor="test-purpose" className="text-sm font-medium">¿Qué quieres probar?</label>
                <Input id="test-purpose" value={purpose} onChange={(e) => setPurpose(e.target.value)} maxLength={120} required placeholder="Ej. probar el chat y sus controles" />
              </div>
              <div className="grid gap-1.5">
                <label htmlFor="test-instructions" className="text-sm font-medium">Instrucciones adicionales</label>
                <Textarea id="test-instructions" value={instructions} onChange={(e) => setInstructions(e.target.value)} maxLength={500} rows={3} placeholder="Escribe las instrucciones para esta sesión (opcional)." />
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
            <Button type="submit" variant="brand" className="mt-5 h-11 w-full" disabled={!purpose.trim() || !acceptBot || !acceptLinux}>
              <Bot className="mr-2 h-4 w-4" /> Entrar como Test
            </Button>
            <p className="mt-3 text-center text-xs text-muted-foreground">No crea una cuenta real, no accede a datos de usuarios y no llama a modelos de pago.</p>
          </form>
        ) : (
          <section className="glass glow-border flex min-h-[70vh] flex-1 flex-col overflow-hidden rounded-3xl">
            <header className="flex items-center gap-3 border-b border-border p-4">
              <div className="grid h-11 w-11 place-items-center rounded-xl bg-brand/15"><Bot className="h-6 w-6 text-neon" /></div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 font-semibold"><span>{botName.trim() || "Test"}</span><span className="rounded-md border border-emerald-500/30 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-500">TEST</span></div>
                <p className="text-xs text-muted-foreground">Perfil local · Linux</p>
              </div>
              <div className="flex items-center gap-1 text-xs text-emerald-500"><CheckCircle2 className="h-4 w-4" /> Sin créditos</div>
            </header>
            <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-6">
              {messages.map((message) => (
                <div key={message.id} className={`flex ${message.role === "user" ? "justify-end" : "justify-start"}`}>
                  <div className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm ${message.role === "user" ? "bg-primary text-primary-foreground" : "border border-border bg-background/70"}`}>
                    {message.role === "bot" && <div className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-neon"><Bot className="h-3.5 w-3.5" /> Test Bot</div>}
                    <p className="whitespace-pre-wrap">{message.text}</p>
                  </div>
                </div>
              ))}
            </div>
            <form onSubmit={sendMessage} className="border-t border-border p-3 sm:p-4">
              <div className="flex items-end gap-2">
                <Textarea value={draft} onChange={(e) => setDraft(e.target.value)} rows={2} maxLength={1000} placeholder="Escribe un mensaje de prueba…" className="max-h-32 min-h-12 resize-y" />
                <Button type="submit" variant="brand" size="icon" aria-label="Enviar mensaje" disabled={!draft.trim()}><Send className="h-4 w-4" /></Button>
              </div>
              <p className="mt-2 text-center text-[11px] text-muted-foreground">Demostración local. Las respuestas no las genera un modelo de IA.</p>
            </form>
          </section>
        )}
      </div>
    </div>
  );
}
