import { createFileRoute } from "@tanstack/react-router";
import { ComingSoon } from "@/components/common/ComingSoon";

export const Route = createFileRoute("/pricing")({
  head: () => ({
    meta: [
      { title: "Precios y comparación — POWERFUL AI" },
      { name: "description", content: "Precios y comparación en POWERFUL AI." },
      { property: "og:title", content: "Precios y comparación — POWERFUL AI" },
      { property: "og:description", content: "Precios y comparación en POWERFUL AI." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => <ComingSoon title="Precios y comparación" />,
});
