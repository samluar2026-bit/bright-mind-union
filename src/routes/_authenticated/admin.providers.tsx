import { createFileRoute } from "@tanstack/react-router";
import { ComingSoon } from "@/components/common/ComingSoon";

export const Route = createFileRoute("/_authenticated/admin/providers")({
  head: () => ({
    meta: [
      { title: "Proveedores — POWERFUL AI" },
      { name: "description", content: "Proveedores en POWERFUL AI." },
      { property: "og:title", content: "Proveedores — POWERFUL AI" },
      { property: "og:description", content: "Proveedores en POWERFUL AI." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => <ComingSoon title="Proveedores" />,
});
