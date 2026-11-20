import { createFileRoute } from "@tanstack/react-router";
import { ComingSoon } from "@/components/common/ComingSoon";

export const Route = createFileRoute("/_authenticated/admin/users")({
  head: () => ({
    meta: [
      { title: "Usuarios — POWERFUL AI" },
      { name: "description", content: "Usuarios en POWERFUL AI." },
      { property: "og:title", content: "Usuarios — POWERFUL AI" },
      { property: "og:description", content: "Usuarios en POWERFUL AI." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => <ComingSoon title="Usuarios" />,
});
