import { describe, expect, it } from "vitest";
import { parseMusicBlock, parseStoredMusic, visibleMusicText } from "@/lib/browser-music";
import { MEDIA_DECISION_PROMPT, parseMediaDecision } from "@/lib/server/chat-media.server";

const music = {
  title: "Camino de luz",
  style: "Pop electrónico",
  bpm: 100,
  notes: ["C4", "D4", "E4", "G4", "A4", "G4", "E4", "D4"],
  chords: [
    ["C3", "E3", "G3"],
    ["A2", "C3", "E3"],
  ],
  lyrics: "Cada paso enciende el día\nY una nueva voz me guía",
};

describe("browser music composition", () => {
  it("accepts a semantic music decision when optional router fields are omitted", () => {
    expect(parseMediaDecision('```json\n{"action":"create_music","explanation":"Prepararé una composición"}\n```')).toEqual({
      action: "create_music", query: "", count: 1, explanation: "Prepararé una composición",
    });
  });
  it("routes video creation and asks before using attached image references", () => {
    expect(parseMediaDecision('{"action":"create_video","useReferences":true}')).toEqual({
      action: "create_video", query: "", count: 1, explanation: "", useReferences: true,
    });
    expect(parseMediaDecision('{"action":"ask_video_references"}')?.action).toBe("ask_video_references");
    expect(MEDIA_DECISION_PROMPT).toContain("ask_video_references");
    expect(MEDIA_DECISION_PROMPT).toContain("Canvas 2D");
  });
  it("uses semantic intent and conversation context rather than keyword matching", () => {
    expect(MEDIA_DECISION_PROMPT).toContain("intención semántica");
    expect(MEDIA_DECISION_PROMPT).toContain("No dependas de palabras clave");
    expect(MEDIA_DECISION_PROMPT).toContain("preguntas, explicaciones");
  });
  it("extracts a valid composition without showing its internal marker", () => {
    const fence = String.fromCharCode(96).repeat(3);
    const raw = "Preparé una canción original.\n\n" + fence + "bright-music\n" + JSON.stringify(music) + "\n" + fence;
    const parsed = parseMusicBlock(raw);
    expect(parsed.text).toBe("Preparé una canción original.");
    expect(parsed.music).toEqual(music);
  });

  it("hides the composition block while the assistant is still streaming", () => {
    const fence = String.fromCharCode(96).repeat(3);
    expect(visibleMusicText("Aquí está la canción.\n" + fence + "bright-music")).toBe("Aquí está la canción.");
  });

  it("restores saved compositions from message attachments", () => {
    expect(parseStoredMusic({ kind: "music", ...music })).toEqual(music);
  });


  it("uses a later repaired composition when an earlier music block is malformed", () => {
    const fence = String.fromCharCode(96).repeat(3);
    const raw = "Primera respuesta.\n" + fence + "bright-music\n{ inválido }\n" + fence +
      "\n" + fence + "bright-music\n" + JSON.stringify(music) + "\n" + fence;
    const parsed = parseMusicBlock(raw);
    expect(parsed.music).toEqual(music);
    expect(parsed.text).toContain("Primera respuesta.");
  });

  it("rejects malformed or incomplete composition data", () => {
    expect(parseStoredMusic({ kind: "music", title: "Sin notas", bpm: 100 })).toBeUndefined();
  });
});
