import { createFileRoute } from "@tanstack/react-router";
import { ComingSoon } from "@/components/common/ComingSoon";

export const Route = createFileRoute("/_authenticated/admin/stats")({
  head: () => ({
    meta: [
      { title: "Estadísticas — POWERFUL AI" },
      { name: "description", content: "Estadísticas en POWERFUL AI." },
      { property: "og:title", content: "Estadísticas — POWERFUL AI" },
      { property: "og:description", content: "Estadísticas en POWERFUL AI." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => <ComingSoon title="Estadísticas" />,
});
