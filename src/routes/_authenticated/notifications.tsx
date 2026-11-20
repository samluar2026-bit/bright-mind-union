import { createFileRoute } from "@tanstack/react-router";
import { ComingSoon } from "@/components/common/ComingSoon";

export const Route = createFileRoute("/_authenticated/notifications")({
  head: () => ({
    meta: [
      { title: "Notificaciones — POWERFUL AI" },
      { name: "description", content: "Notificaciones en POWERFUL AI." },
      { property: "og:title", content: "Notificaciones — POWERFUL AI" },
      { property: "og:description", content: "Notificaciones en POWERFUL AI." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => <ComingSoon title="Notificaciones" />,
});
