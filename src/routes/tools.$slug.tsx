import { createFileRoute } from "@tanstack/react-router";
import { ComingSoon } from "@/components/common/ComingSoon";

export const Route = createFileRoute("/tools/$slug")({
  head: () => ({
    meta: [
      { title: "Herramienta — POWERFUL AI" },
      { name: "description", content: "Herramienta en POWERFUL AI." },
      { property: "og:title", content: "Herramienta — POWERFUL AI" },
      { property: "og:description", content: "Herramienta en POWERFUL AI." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => <ComingSoon title="Herramienta" />,
});
