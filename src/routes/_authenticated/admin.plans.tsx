import { createFileRoute } from "@tanstack/react-router";
import { ComingSoon } from "@/components/common/ComingSoon";

export const Route = createFileRoute("/_authenticated/admin/plans")({
  head: () => ({
    meta: [
      { title: "Planes — POWERFUL AI" },
      { name: "description", content: "Planes en POWERFUL AI." },
      { property: "og:title", content: "Planes — POWERFUL AI" },
      { property: "og:description", content: "Planes en POWERFUL AI." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => <ComingSoon title="Planes" />,
});
