import { useState } from "react";
import { Brain, Check, ChevronDown, FileText, Globe, Link2, Loader2, X, Search, Sparkles, Video, Code2, Pencil, Bot, Music2, Image as ImageIcon, ClipboardList } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Step } from "@/lib/ai-client";
import { cn } from "@/lib/utils";

type Props = { reasoning: string; steps: Step[]; thinking: boolean; thoughtMs: number | null };

/** Splits the reasoning text at the points where each step happened, so steps appear inline. */
export function interleave(reasoning: string, steps: Step[]) {
  const sorted = [...steps].sort((a, b) => (a.at ?? 0) - (b.at ?? 0));
  const parts: ({ type: "text"; text: string } | { type: "step"; step: Step })[] = [];
  let pos = 0;
  for (const st of sorted) {
    const at = Math.min(Math.max(st.at ?? 0, pos), reasoning.length);
    if (at > pos) parts.push({ type: "text", text: reasoning.slice(pos, at) });
    parts.push({ type: "step", step: st });
    pos = at;
  }
  if (pos < reasoning.length) parts.push({ type: "text", text: reasoning.slice(pos) });
  return parts.filter((p) => p.type === "step" || p.text.trim());
}

const KIND_ICON = { search: Globe, read: Link2, digest: FileText, image_search: Search, image_create: ImageIcon, video: Video, create_web: Code2, edit_web: Pencil, agent: Bot, music: Music2, message_form: ClipboardList } as const;

function StepLine({ step }: { step: Step }) {
  const Icon = KIND_ICON[step.kind] ?? Globe;
  return (
    <div className="flex flex-wrap items-center gap-2 py-1 text-[13px] text-muted-foreground">
      <span className="text-muted-foreground/60">↳</span>
      <span className="relative flex shrink-0 items-center gap-0.5 text-neon">{step.kind === "image_search" && <svg viewBox="0 0 8 14" className="h-3.5 w-2" aria-hidden="true"><path d="M1 3h5M0 7h4M1 11h5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /></svg>}<Icon className="h-3.5 w-3.5" /></span>
      <span className="min-w-0 flex-1 truncate">{step.label}</span>
      {step.state === "run" ? (
        <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-neon" aria-label="En curso" />
      ) : step.state === "ok" ? (
        <Check className="h-3.5 w-3.5 shrink-0 text-primary" aria-label="Listo" />
      ) : (
        <X className="h-3.5 w-3.5 shrink-0 text-destructive" aria-label="No se pudo" />
      )}
      {step.state === "fail" && step.reason && (
        <p className="basis-full pl-8 text-xs leading-relaxed text-destructive/90">{step.reason}</p>
      )}
    </div>
  );
}

export function ReasoningPanel({ reasoning, steps, thinking, thoughtMs }: Props) {
  const [open, setOpen] = useState(false);
  const secs = thoughtMs ? Math.max(1, Math.round(thoughtMs / 1000)) : null;
  const label = thinking ? "Pensando…" : secs ? `Pensó durante ${secs} s` : "Razonamiento";
  const parts = interleave(reasoning, steps);

  return (
    <div className="mb-3">
      <Button
        variant="ghost"
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="glass inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-sm text-muted-foreground transition hover:border-primary/50 hover:text-foreground"
      >
        <Brain className={cn("h-4 w-4 text-neon", thinking && "animate-pulse")} />
        <span className={cn(thinking && "shimmer-text")}>{label}</span>
        <ChevronDown className={cn("h-3.5 w-3.5 transition-transform", open && "rotate-180")} />
      </Button>
      {open && (
        <div className="mt-2 max-h-96 overflow-y-auto border-l-2 border-primary/30 pl-4 animate-in fade-in-0 slide-in-from-top-1">
          {parts.length === 0 ? (
            <p className="text-[13px] italic text-muted-foreground">Empezando a pensar…</p>
          ) : (
            parts.map((p, i) =>
              p.type === "step" ? (
                <StepLine key={p.step.id} step={p.step} />
              ) : (
                <p key={i} className="whitespace-pre-wrap py-1 text-[13.5px] leading-relaxed text-muted-foreground">
                  {p.text.trim()}
                </p>
              ),
            )
          )}
        </div>
      )}
    </div>
  );
}
