import { createFileRoute } from "@tanstack/react-router";
import { ComingSoon } from "@/components/common/ComingSoon";

export const Route = createFileRoute("/terms")({
  head: () => ({
    meta: [
      { title: "Condiciones — POWERFUL AI" },
      { name: "description", content: "Condiciones en POWERFUL AI." },
      { property: "og:title", content: "Condiciones — POWERFUL AI" },
      { property: "og:description", content: "Condiciones en POWERFUL AI." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => <ComingSoon title="Condiciones" />,
});
