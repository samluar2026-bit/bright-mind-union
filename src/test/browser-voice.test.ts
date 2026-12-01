import { describe, expect, it } from "vitest";
import { chooseSpanishVoice, spokenText, VOICE_PITCH, VOICE_RATE } from "@/lib/browser-voice";

describe("browser call voice", () => {
  it("prefers a masculine Peruvian voice when available", () => {
    const voice = chooseSpanishVoice([{ name: "Jorge", lang: "es-MX" }, { name: "Juan", lang: "es-PE" }, { name: "English male", lang: "en-US" }]);
    expect(voice?.name).toBe("Juan");
  });
  it("uses the agreed pitch and speed", () => {
    expect(VOICE_PITCH).toBe(1.10);
    expect(VOICE_RATE).toBe(1.08);
  });
  it("does not read image URLs or executable code aloud", () => {
    expect(spokenText("Hola. ![foto](https://example.org/a.jpg)\n```js\nalert(1)\n```\n[Fuente](https://example.org)")).toBe("Hola.  \n \nFuente");
  });
});