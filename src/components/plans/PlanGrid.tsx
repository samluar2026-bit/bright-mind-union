import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Check, Crown, Infinity as InfinityIcon, Sparkle, Zap } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/hooks/use-auth";
import { fmtMoney, useCurrentPlan, usePlans, useSettings, type Plan } from "@/lib/queries";
import { cn } from "@/lib/utils";

export function BillingToggle({ value, onChange, discount }: { value: "monthly" | "yearly"; onChange: (v: "monthly" | "yearly") => void; discount: number }) {
  return (
    <div className="glass inline-flex rounded-full p-1 text-sm">
      {(["monthly", "yearly"] as const).map((v) => (
        <button key={v} onClick={() => onChange(v)} className={cn("rounded-full px-4 py-1.5 font-medium transition", value === v ? "bg-brand text-primary-foreground shadow-glow" : "text-muted-foreground hover:text-foreground")}>
          {v === "monthly" ? "Mensual" : `Anual · -${discount}%`}
        </button>
      ))}
    </div>
  );
}

function PlanIcon({ plan }: { plan: Plan }) {
  if (plan.slug === "infinity") return <InfinityIcon className="h-4 w-4" />;
  if (plan.rank >= 6) return <Crown className="h-4 w-4" />;
  if (plan.rank >= 3) return <Zap className="h-4 w-4" />;
  return <Sparkle className="h-4 w-4" />;
}

export function PlanCard({ plan, period, current }: { plan: Plan; period: "monthly" | "yearly"; current?: boolean }) {
  const { user } = useAuth();
  const settings = useSettings();
  const paymentsEnabled = settings.data?.["payments_enabled"] === true;
  const price = period === "monthly" ? Number(plan.price_monthly) : Number(plan.price_yearly);
  const flagship = plan.slug === "infinity";
  return (
    <div className={cn("glass relative flex flex-col rounded-2xl p-5 transition hover:-translate-y-0.5", (plan.is_featured || flagship) && "glow-border shadow-glow")}>
      {plan.is_featured && <span className="absolute -top-2.5 left-5 rounded-full bg-brand px-2.5 py-0.5 text-[11px] font-bold text-primary-foreground">Más popular</span>}
      {flagship && <span className="absolute -top-2.5 left-5 rounded-full bg-brand px-2.5 py-0.5 text-[11px] font-bold text-primary-foreground">Plan insignia</span>}
      <div className="flex items-center justify-between">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-glass-border bg-accent/50 px-2.5 py-0.5 text-[11px] font-bold tracking-widest text-neon">
          <PlanIcon plan={plan} /> {plan.badge || plan.name}
        </span>
        {current && <span className="text-[11px] font-semibold text-success">Tu plan</span>}
      </div>
      <h3 className="mt-3 text-xl font-bold tracking-wider">{plan.name}</h3>
      <p className="mt-1 min-h-10 text-sm text-muted-foreground">{plan.tagline}</p>
      <div className="mt-4 flex items-baseline gap-1">
        <span className="font-display text-3xl font-bold">{price === 0 ? "Gratis" : fmtMoney(price, plan.currency)}</span>
        {price > 0 && <span className="text-sm text-muted-foreground">/{period === "monthly" ? "mes" : "año"}</span>}
      </div>
      {period === "yearly" && price > 0 && <p className="text-xs text-muted-foreground">≈ {fmtMoney(price / 12, plan.currency)} al mes, facturado anualmente</p>}
      <ul className="mt-4 flex-1 space-y-2 text-sm">
        {plan.features.map((f) => (
          <li key={f} className="flex gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-neon" /> {f}</li>
        ))}
      </ul>
      <div className="mt-4 grid grid-cols-2 gap-2 rounded-xl bg-muted/50 p-3 text-xs">
        <span className="text-muted-foreground">Mensajes/mes</span><span className="text-right font-semibold">{plan.monthly_messages.toLocaleString("es")}</span>
        <span className="text-muted-foreground">Herramientas/día</span><span className="text-right font-semibold">{plan.daily_tool_runs.toLocaleString("es")}</span>
        <span className="text-muted-foreground">Imágenes IA/mes</span><span className="text-right font-semibold">{plan.monthly_images.toLocaleString("es")}</span>
        <span className="text-muted-foreground">Anuncios</span><span className="text-right font-semibold">{plan.no_ads ? "No" : "Sí"}</span>
      </div>
      <div className="mt-4">
        {current ? (
          <Button variant="outline" className="w-full" disabled>Plan actual</Button>
        ) : price === 0 ? (
          <Button asChild variant="outline" className="w-full"><Link to={user ? "/chat" : "/auth"}>{user ? "Usar gratis" : "Crear cuenta gratis"}</Link></Button>
        ) : !user ? (
          <Button asChild variant={plan.is_featured || flagship ? "brand" : "default"} className="w-full"><Link to="/auth" search={{ mode: "signup" }}>Contratar {plan.name}</Link></Button>
        ) : (
          <Button
            variant={plan.is_featured || flagship ? "brand" : "default"}
            className="w-full"
            onClick={() =>
              paymentsEnabled
                ? toast.info("Redirigiendo al pago seguro…")
                : toast.warning("Los pagos todavía no están activados", { description: "El plan solo se activará cuando el pago se confirme en el servidor. Vuelve pronto." })
            }
          >
            Contratar {plan.name}
          </Button>
        )}
        {!paymentsEnabled && price > 0 && <p className="mt-2 text-center text-[11px] text-muted-foreground">Pagos en configuración</p>}
      </div>
    </div>
  );
}

export function PlanGrid({ limit }: { limit?: number }) {
  const plans = usePlans();
  const settings = useSettings();
  const { plan: current } = useCurrentPlan();
  const { user } = useAuth();
  const [period, setPeriod] = useState<"monthly" | "yearly">("monthly");
  const discount = Number(settings.data?.["yearly_discount_percent"] ?? 20);
  const list = limit ? plans.data?.slice(0, limit) : plans.data;
  return (
    <div>
      <div className="mb-6 flex justify-center"><BillingToggle value={period} onChange={setPeriod} discount={discount} /></div>
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {plans.isLoading && Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-[460px] rounded-2xl" />)}
        {plans.error && <p className="text-sm text-destructive">No se pudieron cargar los planes.</p>}
        {list?.map((p) => <PlanCard key={p.id} plan={p} period={period} current={!!user && current?.id === p.id} />)}
      </div>
    </div>
  );
}
