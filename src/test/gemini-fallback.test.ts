import { afterEach, describe, expect, it, vi } from "vitest";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe("Gemini backup disabled", () => {
  it("does not call Gemini when Groq quota is exhausted", async () => {
    vi.stubEnv("GEMINI_API_KEY", "test-gemini-key");
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith("/models")) {
        return new Response(JSON.stringify({ data: [{ id: "openai/gpt-oss-20b" }] }), { status: 200 });
      }
      return new Response(JSON.stringify({ error: { message: "insufficient_quota" } }), {
        status: 429,
        headers: { "Content-Type": "application/json" },
      });
    });
    vi.stubGlobal("fetch", fetchMock);

    const { runEngine } = await import("@/lib/server/groq.server");
    const events: unknown[] = [];
    const result = await runEngine({
      apiKey: "test-groq-key",
      chain: ["openai/gpt-oss-20b"],
      messages: [{ role: "user", content: "Hola." }],
      temperature: 0.7,
      search: false,
      signal: new AbortController().signal,
      emit: (event) => events.push(event),
      allowGeminiFallback: true,
      waitBudgetMs: 1,
    });

    expect(result.error).toBe("paused");
    expect(fetchMock.mock.calls.filter(([url]) => String(url).includes("generativelanguage.googleapis.com"))).toHaveLength(0);
    expect(events.some((event) => (event as { type?: string }).type === "provider_fallback")).toBe(false);
  });
});
