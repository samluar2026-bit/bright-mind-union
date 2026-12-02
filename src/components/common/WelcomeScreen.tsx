import { useEffect, useState } from "react";
import { useRouterState } from "@tanstack/react-router";
import { Check, X } from "lucide-react";
import { LogoMark } from "@/components/brand/Logo";

const FEATURES = [
  "Respuestas claras y bien explicadas",
  "Respuestas para matemáticas, paso a paso",
];

export function WelcomeScreen() {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!pathname.startsWith("/chat")) {
      setOpen(false);
      return;
    }

    try {
      setOpen(sessionStorage.getItem("bright-welcome") !== "seen");
    } catch {
      setOpen(true);
    }
  }, [pathname]);

  const close = () => {
    try {
      sessionStorage.setItem("bright-welcome", "seen");
    } catch {
      // The welcome can still be dismissed when storage is unavailable.
    }
    setOpen(false);
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[150] flex min-h-dvh flex-col items-center justify-center overflow-y-auto bg-background px-6 py-12 text-center"
      role="dialog"
      aria-modal="true"
      aria-labelledby="welcome-title"
    >
      <button
        type="button"
        onClick={close}
        aria-label="Cerrar bienvenida"
        title="Cerrar"
        className="absolute right-5 top-5 grid h-11 w-11 place-items-center rounded-full border border-destructive/30 bg-destructive/10 text-destructive transition duration-200 hover:scale-105 hover:bg-destructive/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-destructive"
      >
        <X className="h-5 w-5" />
      </button>

      <div className="welcome-intro flex w-full max-w-lg flex-col items-center">
        <div className="mb-7 grid h-28 w-28 place-items-center rounded-[2rem] border border-primary/25 bg-primary/10 shadow-[0_0_55px_hsl(var(--primary)/0.16)]">
          <LogoMark className="h-[4.5rem] w-[4.5rem]" animated />
        </div>

        <p className="mb-3 text-xs font-semibold uppercase tracking-[0.28em] text-primary">
          POWERFUL AI
        </p>
        <h1
          id="welcome-title"
          className="max-w-md font-display text-3xl font-bold leading-tight sm:text-4xl"
        >
          La IA que resuelve matemáticas en tiempo real
        </h1>
        <p className="mt-4 max-w-sm text-sm leading-relaxed text-muted-foreground sm:text-base">
          Te ayuda a entender tus preguntas con explicaciones claras y sencillas.
        </p>

        <div className="mt-9 grid w-full gap-3 text-left">
          {FEATURES.map((feature, index) => (
            <div
              key={feature}
              className="welcome-feature flex items-center gap-3 rounded-2xl border border-border/80 bg-card/70 px-4 py-4 shadow-sm"
              style={{ animationDelay: `${650 + index * 420}ms` }}
            >
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-emerald-500/12 text-emerald-500">
                <Check className="h-5 w-5" strokeWidth={3} />
              </span>
              <span className="text-sm font-medium leading-relaxed sm:text-base">
                {feature}
              </span>
            </div>
          ))}
        </div>
      </div>

      <style>{`
        @keyframes welcome-enter {
          from { opacity: 0; transform: translateY(18px) scale(.985); }
          to { opacity: 1; transform: translateY(0) scale(1); }
        }
        @keyframes welcome-feature-enter {
          from { opacity: 0; transform: translateY(14px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .welcome-intro { animation: welcome-enter 720ms cubic-bezier(.2,.75,.25,1) both; }
        .welcome-feature { opacity: 0; animation: welcome-feature-enter 650ms cubic-bezier(.2,.75,.25,1) both; }
        @media (prefers-reduced-motion: reduce) {
          .welcome-intro, .welcome-feature { animation: none; opacity: 1; transform: none; }
        }
      `}</style>
    </div>
  );
}
