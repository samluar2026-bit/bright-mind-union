import { createFileRoute } from "@tanstack/react-router";
import { ComingSoon } from "@/components/common/ComingSoon";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({
    meta: [
      { title: "Dashboard — POWERFUL AI" },
      { name: "description", content: "Dashboard en POWERFUL AI." },
      { property: "og:title", content: "Dashboard — POWERFUL AI" },
      { property: "og:description", content: "Dashboard en POWERFUL AI." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => <ComingSoon title="Dashboard" />,
});
