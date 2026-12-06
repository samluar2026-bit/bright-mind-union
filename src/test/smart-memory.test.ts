import { beforeEach, describe, expect, it, vi } from "vitest";

const { from } = vi.hoisted(() => ({ from: vi.fn() }));

vi.mock("@/integrations/supabase/client", () => ({ supabase: { from } }));

import {
  addSmartMemories,
  deleteAllSmartMemories,
  setSmartMemoryEnabled,
} from "@/lib/smart-memory";

type Result = { data?: unknown; error: { message: string } | null };

function query(result: Result) {
  const chain: Record<string, unknown> = {};
  const methods = ["select", "eq", "order", "limit", "upsert", "insert", "delete", "in"];
  for (const method of methods) chain[method] = vi.fn(() => chain);
  chain["maybeSingle"] = vi.fn(() => Promise.resolve(result));
  chain["then"] = (resolve: (value: Result) => unknown) => Promise.resolve(result).then(resolve);
  return chain as Record<string, ReturnType<typeof vi.fn>> & { then: unknown };
}

describe("Memoria inteligente en Lovable Cloud", () => {
  beforeEach(() => from.mockReset());

  it("guarda la activación en la tabla Cloud de la cuenta", async () => {
    const settings = query({ data: null, error: null });
    from.mockReturnValue(settings);

    await setSmartMemoryEnabled("user-1", true);

    expect(from).toHaveBeenCalledWith("user_memory_settings");
    expect(settings["upsert"]).toHaveBeenCalledWith(
      { user_id: "user-1", enabled: true, updated_at: expect.any(String) },
      { onConflict: "user_id" },
    );
  });

  it("guarda recuerdos nuevos en Cloud y descarta duplicados o datos sensibles", async () => {
    const settings = query({ data: { enabled: true }, error: null });
    const existing = query({
      data: [{ id: "memory-1", user_id: "user-1", content: "Prefiero respuestas breves", created_at: "2026-12-01T00:00:00.000Z" }],
      error: null,
    });
    const inserted = query({
      data: [{ id: "memory-2", user_id: "user-1", content: "Mi proyecto actual se llama POWERFUL AI", created_at: "2026-12-06T00:00:00.000Z" }],
      error: null,
    });
    from.mockImplementation((table: string) => {
      if (table === "user_memory_settings") return settings;
      if (table === "user_memories" && inserted["insert"]?.mock.calls.length) return inserted;
      return existing;
    });

    const saved = await addSmartMemories("user-1", [
      "prefiero respuestas breves!",
      "Mi contraseña secreta es muy importante",
      "Mi proyecto actual se llama POWERFUL AI",
    ]);

    expect(saved).toBe(1);
    expect(inserted["insert"]).toHaveBeenCalledWith([
      { user_id: "user-_toBeDeleted", content: "Mi proyecto actual se llama POWERFUL AI" },
    ]);
  });

  it("borra todos los recuerdos solamente de la cuenta activa", async () => {
    const memories = query({ data: null, error: null });
    from.mockReturnValue(memories);

    await deleteAllSmartMemories("user-1");

    expect(from).toHaveBeenCalledWith("user_memories");
    expect(memories["delete"]).toHaveBeenCalled();
    expect(memories["eq"]).toHaveBeenCalledWith("user_id", "user-1");
  });
});
