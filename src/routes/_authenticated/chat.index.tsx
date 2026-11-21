import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/_authenticated/chat/")({
  head: () => ({
    meta: [
      { title: "Chat AI — POWERFUL AI" },
      { name: "description", content: "Conversa con la IA de POWERFUL AI: búsqueda web real, visión de imágenes y lectura de documentos." },
      { property: "og:title", content: "Chat AI — POWERFUL AI" },
      { property: "og:description", content: "Chat con IA real: búsqueda web, imágenes, PDF y HTML." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => null,
});
