import { createFileRoute } from "@tanstack/react-router";
import { ComingSoon } from "@/components/common/ComingSoon";

export const Route = createFileRoute("/_authenticated/admin/ads")({
  head: () => ({
    meta: [
      { title: "Publicidad — POWERFUL AI" },
      { name: "description", content: "Publicidad en POWERFUL AI." },
      { property: "og:title", content: "Publicidad — POWERFUL AI" },
      { property: "og:description", content: "Publicidad en POWERFUL AI." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => <ComingSoon title="Publicidad" />,
});
