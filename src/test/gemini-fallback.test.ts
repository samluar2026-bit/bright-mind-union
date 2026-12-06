import { afterEach, describe, expect, it, vi } from "vitest";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe("Gemini fallback web search protection", () => {
  it("keeps web-search requests on Groq instead of switching to Gemini", async () => {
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
      waitBudgetMs: 0,
    });

    expect(result).toMatchObject({
      ok: false,
      text: "",
      error: "paused",
    });
    expect(events).not.toContainEqual(expect.objectContaining({ type: "provider_fallback" }));
    const completionCalls = fetchMock.mock.calls.filter(([url]) => String(url).includes("/chat/completions"));
    expect(completionCalls).toHaveLength(1);
    expect(String(completionCalls[0][0])).toContain("api.groq.com");
  });
});
