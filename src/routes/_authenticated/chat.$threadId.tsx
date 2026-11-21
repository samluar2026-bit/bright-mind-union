import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/_authenticated/chat/$threadId")({
  head: () => ({
    meta: [
      { title: "Conversación — POWERFUL AI" },
      { name: "description", content: "Tu conversación con la IA de POWERFUL AI." },
      { property: "og:title", content: "Conversación — POWERFUL AI" },
      { property: "og:description", content: "Tu conversación con la IA de POWERFUL AI." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => null,
});
