import { createFileRoute } from "@tanstack/react-router";
import { ComingSoon } from "@/components/common/ComingSoon";

export const Route = createFileRoute("/_authenticated/subscription")({
  head: () => ({
    meta: [
      { title: "Suscripción — POWERFUL AI" },
      { name: "description", content: "Suscripción en POWERFUL AI." },
      { property: "og:title", content: "Suscripción — POWERFUL AI" },
      { property: "og:description", content: "Suscripción en POWERFUL AI." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => <ComingSoon title="Suscripción" />,
});
