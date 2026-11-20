import { createFileRoute } from "@tanstack/react-router";
import { ComingSoon } from "@/components/common/ComingSoon";

export const Route = createFileRoute("/_authenticated/chat/")({
  head: () => ({
    meta: [
      { title: "Chat AI — POWERFUL AI" },
      { name: "description", content: "Chat AI en POWERFUL AI." },
      { property: "og:title", content: "Chat AI — POWERFUL AI" },
      { property: "og:description", content: "Chat AI en POWERFUL AI." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => <ComingSoon title="Chat AI" />,
});
