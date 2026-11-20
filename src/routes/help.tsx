import { createFileRoute } from "@tanstack/react-router";
import { ComingSoon } from "@/components/common/ComingSoon";

export const Route = createFileRoute("/help")({
  head: () => ({
    meta: [
      { title: "Centro de ayuda — POWERFUL AI" },
      { name: "description", content: "Centro de ayuda en POWERFUL AI." },
      { property: "og:title", content: "Centro de ayuda — POWERFUL AI" },
      { property: "og:description", content: "Centro de ayuda en POWERFUL AI." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => <ComingSoon title="Centro de ayuda" />,
});
