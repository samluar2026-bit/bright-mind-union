import { describe, expect, it } from "vitest";
import { estimateTokens, fitHistory, inputBudget, splitChunks } from "@/lib/server/context.server";

describe("context fitting for big files and long chats", () => {
  it("splits a huge text into parts without losing a single character", () => {
    const text = Array.from({ length: 3000 }, (_, i) => `Párrafo ${i}: ${"dato ".repeat(20)}`).join("\n\n");
    const parts = splitChunks(text, 4000);
    expect(parts.length).toBeGreaterThan(1);
    expect(parts.join("")).toBe(text);
    for (const p of parts) expect(estimateTokens(p)).toBeLessThanOrEqual(4000);
  });

  it("keeps the default context below the configured token budget", () => {
    expect(inputBudget()).toBeLessThan(8000);
  });

  it("allocates more context to React web generation without exceeding the configured token budget", () => {
    expect(inputBudget("react")).toBeGreaterThan(inputBudget());
    expect(inputBudget("react")).toBeLessThanOrEqual(8000);
  });

  it("keeps the newest messages and drops the oldest when the chat is long", () => {
    const history = Array.from({ length: 60 }, (_, i) => ({ role: (i % 2 ? "assistant" : "user") as "user" | "assistant", content: `mensaje ${i} ${"x".repeat(1500)}` }));
    const { kept, omitted } = fitHistory(history, 2000);
    expect(omitted).toBeGreaterThan(0);
    expect(kept[kept.length - 1]?.content.startsWith("mensaje 59")).toBe(true);
    expect(kept.reduce((n, m) => n + estimateTokens(m.content), 0)).toBeLessThanOrEqual(2000);
  });
});
