import { createFileRoute } from "@tanstack/react-router";
import { ComingSoon } from "@/components/common/ComingSoon";

export const Route = createFileRoute("/_authenticated/profile")({
  head: () => ({
    meta: [
      { title: "Perfil — POWERFUL AI" },
      { name: "description", content: "Perfil en POWERFUL AI." },
      { property: "og:title", content: "Perfil — POWERFUL AI" },
      { property: "og:description", content: "Perfil en POWERFUL AI." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => <ComingSoon title="Perfil" />,
});
