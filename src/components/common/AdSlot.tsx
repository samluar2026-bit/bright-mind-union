import { useEffect, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import { ExternalLink } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { useCurrentPlan, useSettings } from "@/lib/queries";
import { cn } from "@/lib/utils";

/** Clearly labelled, non-intrusive ad. Hidden for plans with the "sin anuncios" benefit. */
export function AdSlot({ placement, className }: { placement: string; className?: string }) {
  const { user } = useAuth();
  const { plan } = useCurrentPlan();
  const settings = useSettings();
  const enabled = settings.data?.["ads_enabled"] !== false && !(user && plan?.no_ads);
  const { data: ad } = useQuery({
    queryKey: ["ad", placement],
    enabled,
    queryFn: async () => {
      const { data } = await supabase.from("ads").select("*").eq("placement", placement).eq("is_active", true).limit(10);
      if (!data?.length) return null;
      return data[Math.floor(Math.random() * data.length)];
    },
    staleTime: 5 * 60_000,
  });
  const seen = useRef<string | null>(null);
  useEffect(() => {
    if (ad && seen.current !== ad.id) {
      seen.current = ad.id;
      supabase.rpc("record_ad_event", { _ad_id: ad.id, _kind: "impression" });
    }
  }, [ad]);
  if (!enabled || !ad) return null;
  return (
    <aside className={cn("glass rounded-2xl p-3 text-sm", className)} aria-label="Publicidad">
      <div className="mb-2 flex items-center justify-between text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
        <span>Publicidad</span>
        {ad.campaign && <span className="normal-case tracking-normal">{ad.campaign}</span>}
      </div>
      <a
        href={ad.link_url}
        target="_blank"
        rel="sponsored noopener noreferrer"
        onClick={() => supabase.rpc("record_ad_event", { _ad_id: ad.id, _kind: "click" })}
        className="group block"
      >
        {ad.ad_type === "image" && ad.image_url && <img src={ad.image_url} alt={ad.title} loading="lazy" className="mb-2 aspect-[16/9] w-full rounded-lg object-cover" />}
        <p className="font-semibold">{ad.title}</p>
        {ad.body && <p className="mt-1 text-muted-foreground">{ad.body}</p>}
        <span className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-neon group-hover:underline">
          {ad.cta} <ExternalLink className="h-3 w-3" />
        </span>
      </a>
    </aside>
  );
}
