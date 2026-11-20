import { createFileRoute } from "@tanstack/react-router";
import { ComingSoon } from "@/components/common/ComingSoon";

export const Route = createFileRoute("/models")({
  head: () => ({
    meta: [
      { title: "Explorar modelos — POWERFUL AI" },
      { name: "description", content: "Explorar modelos en POWERFUL AI." },
      { property: "og:title", content: "Explorar modelos — POWERFUL AI" },
      { property: "og:description", content: "Explorar modelos en POWERFUL AI." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => <ComingSoon title="Explorar modelos" />,
});
