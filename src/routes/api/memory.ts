import { createFileRoute } from "@tanstack/react-router";

const retiredMemoryEndpoint = () =>
  Response.json(
    {
      error: "memory_moved",
      message: "La memoria inteligente ahora se administra localmente en IndexedDB.",
    },
    { status: 410 },
  );

export const Route = createFileRoute("/api/memory")({
  server: {
    handlers: {
      GET: retiredMemoryEndpoint,
      PATCH: retiredMemoryEndpoint,
      DELETE: retiredMemoryEndpoint,
    },
  },
});
