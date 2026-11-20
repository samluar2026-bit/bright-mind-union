import { createFileRoute } from "@tanstack/react-router";
import { PlanGrid } from "@/components/plans/PlanGrid";

export const Route = createFileRoute("/plans")({
  head: () => ({
    meta: [
      { title: "Planes — POWERFUL AI" },
      { name: "description", content: "Planes de POWERFUL AI desde FREE hasta INFINITY, mensuales o anuales." },
      { property: "og:title", content: "Planes — POWERFUL AI" },
      { property: "og:description", content: "Planes desde FREE hasta INFINITY, mensuales o anuales." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => (
    <div className="mx-auto max-w-[1400px] px-5 py-12">
      <h1 className="text-center text-3xl font-bold sm:text-4xl">Planes de POWERFUL AI</h1>
      <p className="mx-auto mt-2 max-w-xl text-center text-muted-foreground">Elige tu nivel. Los planes de pago solo se activan cuando el pago se confirma en el servidor.</p>
      <div className="mt-10"><PlanGrid /></div>
    </div>
  ),
});
