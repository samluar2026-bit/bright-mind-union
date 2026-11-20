import { createFileRoute } from "@tanstack/react-router";
import { ComingSoon } from "@/components/common/ComingSoon";

export const Route = createFileRoute("/_authenticated/admin/")({
  head: () => ({
    meta: [
      { title: "Panel administrativo — POWERFUL AI" },
      { name: "description", content: "Panel administrativo en POWERFUL AI." },
      { property: "og:title", content: "Panel administrativo — POWERFUL AI" },
      { property: "og:description", content: "Panel administrativo en POWERFUL AI." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => <ComingSoon title="Panel administrativo" />,
});
