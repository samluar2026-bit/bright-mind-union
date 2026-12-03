import { useEffect, useState } from "react";
import { createFileRoute, Link, useParams } from "@tanstack/react-router";
import { Logo, LogoMark } from "@/components/brand/Logo";
import { Markdown } from "@/components/common/Markdown";
import { Button } from "@/components/ui/button";
import { Copy, Check, Link2, AlertTriangle } from "lucide-react";

export const Route = createFileRoute("/share/$token")({ component: SharedResponsePage });

function SharedResponsePage() {
  const { token } = useParams({ from: "/share/$token" });
  const [content, setContent] = useState<string | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "missing">("loading");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const response = await fetch(`/api/shared-response?token=${encodeURIComponent(token)}`, {
          method: "GET",
          cache: "no-store",
          credentials: "omit",
        });
        const result = await response.json().catch(() => ({})) as { content?: string };
        if (!active) return;
        if (!response.ok || typeof result.content !== "string" || !result.content) {
          setState("missing");
          return;
        }
        setContent(result.content);
        setState("ready");
      } catch {
        if (active) setState("missing");
      }
    })();
    return () => { active = false; };
  }, [token]);

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch { /* clipboard may be unavailable in some browsers */ }
  };

  return (
    <main className="min-h-screen bg-background px-4 py-10">
      <div className="mx-auto max-w-3xl">
        <header className="mb-8 flex items-center justify-between gap-3">
          <Link to="/" aria-label="POWERFUL AI inicio"><Logo /></Link>
          <Button variant="outline" size="sm" onClick={copyLink}><span className="inline-flex items-center gap-2">{copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}{copied ? "Copiado" : "Copiar enlace"}</span></Button>
        </header>
        <section className="rounded-2xl border border-border/70 bg-card p-5 shadow-card sm:p-8">
          <div className="mb-6 flex items-center gap-3 border-b pb-5">
            <LogoMark className="h-9 w-9" />
            <div><p className="font-semibold">POWERFUL AI</p><p className="text-xs text-muted-foreground">Respuesta compartida públicamente</p></div>
            <Link2 className="ml-auto h-5 w-5 text-muted-foreground" />
          </div>
          {state === "loading" ? <p className="py-12 text-center text-sm text-muted-foreground">Cargando respuesta…</p>
            : state === "missing" ? <div className="py-12 text-center"><AlertTriangle className="mx-auto h-8 w-8 text-muted-foreground" /><h1 className="mt-3 text-lg font-semibold">Este enlace ya no está disponible</h1><p className="mt-1 text-sm text-muted-foreground">Puede haber caducado o haber sido revocado por quien lo creó.</p></div>
            : <article className="prose prose-invert max-w-none break-words"><Markdown>{content ?? ""}</Markdown></article>}
        </section>
        <p className="mt-5 text-center text-xs text-muted-foreground">Compartido mediante POWERFUL AI · <Link to="/" className="underline">Conoce POWERFUL AI</Link></p>
      </div>
    </main>
  );
}
