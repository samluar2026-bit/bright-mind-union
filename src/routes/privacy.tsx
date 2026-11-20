import { createFileRoute } from "@tanstack/react-router";
import { ComingSoon } from "@/components/common/ComingSoon";

export const Route = createFileRoute("/privacy")({
  head: () => ({
    meta: [
      { title: "Privacidad — POWERFUL AI" },
      { name: "description", content: "Privacidad en POWERFUL AI." },
      { property: "og:title", content: "Privacidad — POWERFUL AI" },
      { property: "og:description", content: "Privacidad en POWERFUL AI." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => <ComingSoon title="Privacidad" />,
});
