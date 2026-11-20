import { createFileRoute } from "@tanstack/react-router";
import { ComingSoon } from "@/components/common/ComingSoon";

export const Route = createFileRoute("/_authenticated/history")({
  head: () => ({
    meta: [
      { title: "Historial — POWERFUL AI" },
      { name: "description", content: "Historial en POWERFUL AI." },
      { property: "og:title", content: "Historial — POWERFUL AI" },
      { property: "og:description", content: "Historial en POWERFUL AI." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => <ComingSoon title="Historial" />,
});
