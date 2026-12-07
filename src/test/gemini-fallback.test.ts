import { afterEach, describe, expect, it, vi } from "vitest";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe("Gemini fallback", () => {
  it("uses Gemini for the final answer after Groq quota is exhausted, including search requests", async () => {
    vi.stubEnv("GEMINI_API_KEY", "test-gemini-key");
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith("/models")) {
        return new Response(JSON.stringify({ data: [{ id: "openai/gpt-oss-20b" }] }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (url.includes("api.groq.com")) {
        return new Response(JSON.stringify({ error: { message: "insufficient_quota" } }), {
          status: 429,
          headers: { "Content-Type": "application/json" },
        });
      }
      return new Response(
        'data: {"choices":[{"delta":{"content":"Respuesta de respaldo"},"finish_reason":"stop"}]}\n\ndata: [DONE]\n\n',
        { status: 200, headers: { "Content-Type": "text/event-stream" } },
      );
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
      waitBudgetMs: 1000,
    });

    expect(result).toMatchObject({ ok: true, model: "gemini-3.5-flash-lite", text: "Respuesta de respaldo" });
    expect(events).toContainEqual({ type: "provider_fallback", provider: "Gemini", code: "203" });
    expect(fetchMock.mock.calls.filter(([url]) => String(url).includes("/chat/completions"))).toHaveLength(2);
    const geminiCall = fetchMock.mock.calls.find(([url]) => String(url).includes("generativelanguage.googleapis.com"));
    expect(geminiCall).toBeDefined();
    const requestBody = JSON.parse(String((geminiCall?.[1] as RequestInit).body));
    expect(requestBody.tools).toBeUndefined();
    expect(JSON.stringify(requestBody.messages)).toContain("No tienes búsqueda web");
  });

  it("does not trigger Gemini for a temporary rate limit without quota exhaustion", async () => {
    vi.stubEnv("GEMINI_API_KEY", "test-gemini-key");
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith("/models")) {
        return new Response(JSON.stringify({ data: [{ id: "openai/gpt-oss-20b" }] }), { status: 200 });
      }
      return new Response(JSON.stringify({ error: { message: "rate_limit_exceeded" } }), {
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
    expect(events).not.toContainEqual({ type: "provider_fallback", provider: "Gemini", code: "203" });
  });
});
