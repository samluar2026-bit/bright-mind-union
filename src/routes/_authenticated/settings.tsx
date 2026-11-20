import { createFileRoute } from "@tanstack/react-router";
import { ComingSoon } from "@/components/common/ComingSoon";

export const Route = createFileRoute("/_authenticated/settings")({
  head: () => ({
    meta: [
      { title: "Configuración — POWERFUL AI" },
      { name: "description", content: "Configuración en POWERFUL AI." },
      { property: "og:title", content: "Configuración — POWERFUL AI" },
      { property: "og:description", content: "Configuración en POWERFUL AI." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => <ComingSoon title="Configuración" />,
});
