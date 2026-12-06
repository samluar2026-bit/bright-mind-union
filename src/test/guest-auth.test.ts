import { beforeEach, describe, expect, it, vi } from "vitest";

const { signInAnonymously } = vi.hoisted(() => ({ signInAnonymously: vi.fn() }));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { auth: { signInAnonymously } },
}));

import { signInAsGuest } from "@/lib/guest-auth";

describe("Acceso de invitado", () => {
  beforeEach(() => signInAnonymously.mockReset());

  it("crea una cuenta anónima real con una sesión persistente", async () => {
    signInAnonymously.mockResolvedValue({
      data: { user: { id: "guest-id", is_anonymous: true }, session: { access_token: "guest-token" } },
      error: null,
    });

    const result = await signInAsGuest();

    expect(signInAnonymously).toHaveBeenCalledWith({ options: { data: { display_name: "Invitado" } } });
    expect(result.user.is_anonymous).toBe(true);
    expect(result.session.access_token).toBe("guest-token");
  });

  it("no entra al chat si Cloud no devolvió una sesión", async () => {
    signInAnonymously.mockResolvedValue({ data: { user: null, session: null }, error: null });

    await expect(signInAsGuest()).rejects.toThrow("No se pudo crear la cuenta de invitado");
  });
});
