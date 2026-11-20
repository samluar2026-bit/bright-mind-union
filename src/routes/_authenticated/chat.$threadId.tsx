import { createFileRoute } from "@tanstack/react-router";
import { ComingSoon } from "@/components/common/ComingSoon";

export const Route = createFileRoute("/_authenticated/chat/$threadId")({
  head: () => ({
    meta: [
      { title: "Conversación — POWERFUL AI" },
      { name: "description", content: "Conversación en POWERFUL AI." },
      { property: "og:title", content: "Conversación — POWERFUL AI" },
      { property: "og:description", content: "Conversación en POWERFUL AI." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => <ComingSoon title="Conversación" />,
});
