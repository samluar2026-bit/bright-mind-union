import { createFileRoute } from "@tanstack/react-router";
import { ComingSoon } from "@/components/common/ComingSoon";

export const Route = createFileRoute("/_authenticated/billing")({
  head: () => ({
    meta: [
      { title: "Facturación — POWERFUL AI" },
      { name: "description", content: "Facturación en POWERFUL AI." },
      { property: "og:title", content: "Facturación — POWERFUL AI" },
      { property: "og:description", content: "Facturación en POWERFUL AI." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => <ComingSoon title="Facturación" />,
});
