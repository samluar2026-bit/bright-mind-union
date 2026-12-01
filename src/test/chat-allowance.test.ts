import { describe, expect, it } from "vitest";
import { canSendChat, specialAllowance } from "@/lib/chat-allowance";

describe("400 messages for everyone today", () => {
  it("allows 400 messages even when the monthly balance is zero", () => {
    const now = new Date("2026-12-01T22:20:00Z");
    expect(specialAllowance(now)).toBe(400);
    expect(canSendChat(now, 399, 1000, 1000)).toBe(true);
    expect(canSendChat(now, 400, 1000, 1000)).toBe(false);
  });
  it("expires exactly at midnight Peru and restores the existing plan", () => {
    expect(specialAllowance(new Date("2026-12-02T04:59:59Z"))).toBe(400);
    expect(specialAllowance(new Date("2026-12-02T05:00:00Z"))).toBeNull();
    expect(canSendChat(new Date("2026-12-02T05:00:00Z"), 0, 1000, 1000)).toBe(false);
  });
  it("does not grant the allowance before December 1 in Peru", () => {
    expect(specialAllowance(new Date("2026-12-01T04:59:59Z"))).toBeNull();
  });
});