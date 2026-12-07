import { afterEach, describe, expect, it, vi } from "vitest";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe("Gemini fallback web search protection", () => {
  it("stops before calling Gemini when the request requires web search", async () => {
    vi.stubEnv("GEMINI_API_KEY", "test-gemini-key");
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith("/models")) {
        return new Response(JSON.stringify({ data: [{ id: "openai/gpt-oss-20b" }] }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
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
      messages: [{ role: "user", content: "Busca información actualizada." }],
      temperature: 0.7,
      search: true,
      signal: new AbortController().signal,
      emit: (event) => events.push(event),
      allowGeminiFallback: true,
    });

    expect(result).toMatchObject({
      ok: false,
      model: "gemini-3.5-flash-lite",
      text: "",
      error: "gemini_search_unavailable",
    });
    expect(events).toContainEqual({
      type: "provider_fallback",
      provider: "Gemini",
      code: "203",
    });
    expect(fetchMock.mock.calls.filter(([url]) => String(url).includes("/chat/completions"))).toHaveLength(1);
  });
});
