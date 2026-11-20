import { createFileRoute } from "@tanstack/react-router";
import { ComingSoon } from "@/components/common/ComingSoon";

export const Route = createFileRoute("/_authenticated/favorites")({
  head: () => ({
    meta: [
      { title: "Favoritos — POWERFUL AI" },
      { name: "description", content: "Favoritos en POWERFUL AI." },
      { property: "og:title", content: "Favoritos — POWERFUL AI" },
      { property: "og:description", content: "Favoritos en POWERFUL AI." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => <ComingSoon title="Favoritos" />,
});
