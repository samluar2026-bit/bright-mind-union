import { createFileRoute } from "@tanstack/react-router";
import { ComingSoon } from "@/components/common/ComingSoon";

export const Route = createFileRoute("/_authenticated/admin/tools")({
  head: () => ({
    meta: [
      { title: "Herramientas — POWERFUL AI" },
      { name: "description", content: "Herramientas en POWERFUL AI." },
      { property: "og:title", content: "Herramientas — POWERFUL AI" },
      { property: "og:description", content: "Herramientas en POWERFUL AI." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => <ComingSoon title="Herramientas" />,
});
