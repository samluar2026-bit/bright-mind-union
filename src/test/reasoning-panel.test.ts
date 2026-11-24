import { describe, expect, it } from "vitest";
import { interleave } from "@/components/chat/ReasoningPanel";

describe("reasoning steps", () => {
  it("places each step at the point of the reasoning where it happened", () => {
    const parts = interleave("Primero busco. Luego respondo.", [{ id: "s1", kind: "search", label: "clima Lima", state: "ok", at: 14 }]);
    expect(parts.map((p) => (p.type === "step" ? `[${p.step.label}]` : p.text.trim()))).toEqual(["Primero busco.", "[clima Lima]", "Luego respondo."]);
  });
  it("shows steps even when there is no reasoning text", () => {
    const parts = interleave("", [{ id: "r", kind: "read", label: "es.wikipedia.org", state: "fail", at: 0 }]);
    expect(parts).toHaveLength(1);
  });
});

import { cleanCitations } from "@/components/chat/ChatPage";
describe("answer cleanup", () => {
  it("removes internal search citation marks", () => {
    expect(cleanCitations("Ganó 2-0【6†L16-L22】【7†L73-L76】.")).toBe("Ganó 2-0.");
  });
});
