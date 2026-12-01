/** One-day allowance requested by the owner; expires at midnight in Peru. */
export const TODAY_ALLOWANCE = { start: "2026-12-01T05:00:00.000Z", end: "2026-12-02T05:00:00.000Z", messages: 400 } as const;

export function specialAllowance(now: Date): number | null {
  const time = now.getTime();
  return time >= Date.parse(TODAY_ALLOWANCE.start) && time < Date.parse(TODAY_ALLOWANCE.end) ? TODAY_ALLOWANCE.messages : null;
}

export function canSendChat(now: Date, today: number, month: number, monthlyLimit: number) {
  const allowance = specialAllowance(now);
  return allowance === null ? month < monthlyLimit : today < allowance;
}