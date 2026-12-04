export type MusicSpec = {
  title: string;
  style: string;
  bpm: number;
  notes: string[];
  chords: string[][];
  lyrics: string;
};

const NOTE_PATTERN = /^[A-G](?:#|b)?[2-6]$/i;

function normalizeNote(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const note = value.trim();
  if (!NOTE_PATTERN.test(note)) return undefined;
  return note[0]!.toUpperCase() + note.slice(1, -1).replace("B", "b") + note.slice(-1);
}
const MUSIC_MARKER = String.fromCharCode(96).repeat(3) + "bright-music";

export function parseStoredMusic(value: unknown): MusicSpec | undefined {
  if (!value || typeof value !== "object") return undefined;
  const record = value as Record<string, unknown>;
  return normalizeMusicSpec(record.spec ?? record);
}

function normalizeMusicSpec(value: unknown): MusicSpec | undefined {
  if (!value || typeof value !== "object") return undefined;
  const data = value as Record<string, unknown>;
  const title = typeof data.title === "string" ? data.title.trim().slice(0, 90) : "";
  const style = typeof data.style === "string" ? data.style.trim().slice(0, 100) : "";
  const bpm = Number(data.bpm);
  const notes = Array.isArray(data.notes) ? data.notes.map(normalizeNote).filter((note): note is string => Boolean(note)).slice(0, 48) : [];
  const chords = Array.isArray(data.chords)
    ? data.chords.slice(0, 12).map((chord) => Array.isArray(chord) ? chord.map(normalizeNote).filter((note): note is string => Boolean(note)).slice(0, 4) : []).filter((chord) => chord.length >= 2)
    : [];
  const lyrics = (typeof data.lyrics === "string" ? data.lyrics : Array.isArray(data.lyrics) ? data.lyrics.filter((line): line is string => typeof line === "string").join("\\n") : "").trim().slice(0, 900);
  if (!title || !style || !Number.isFinite(bpm) || bpm < 60 || bpm > 160 || notes.length < 8 || chords.length < 2 || !lyrics) return undefined;
  return { title, style, bpm: Math.round(bpm), notes, chords, lyrics };
}

export function visibleMusicText(raw: string): string {
  const start = raw.toLowerCase().indexOf(MUSIC_MARKER);
  if (start >= 0) return raw.slice(0, start).trimEnd();
  const lower = raw.toLowerCase();
  for (let length = Math.min(MUSIC_MARKER.length - 1, lower.length); length > 0; length--) {
    if (lower.endsWith(MUSIC_MARKER.slice(0, length))) return raw.slice(0, -length).trimEnd();
  }
  return raw;
}

export function parseMusicBlock(raw: string): { text: string; music?: MusicSpec } {
  const closeMarker = String.fromCharCode(96).repeat(3);
  const blockPattern = new RegExp(MUSIC_MARKER + "\\s*([\\s\\S]*?)" + closeMarker, "gi");
  let match: RegExpExecArray | null;
  let valid: { index: number; length: number; music: MusicSpec } | undefined;
  while ((match = blockPattern.exec(raw))) {
    try {
      const music = normalizeMusicSpec(JSON.parse(match[1] ?? ""));
      if (music) { valid = { index: match.index, length: match[0].length, music }; break; }
    } catch { /* Continue to a later repaired block. */ }
  }
  if (valid) return { text: (raw.slice(0, valid.index) + raw.slice(valid.index + valid.length)).trim(), music: valid.music };
  const open = new RegExp(MUSIC_MARKER + "\\b", "i").exec(raw);
  return { text: open ? raw.slice(0, open.index).trimEnd() : raw };
}

function noteFrequency(note: string): number {
  const match = /^([A-G])([#b]?)([2-6])$/.exec(note);
  if (!match) return 440;
  const semitones: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  let pitch = semitones[match[1] ?? "A"] ?? 9;
  if ((match[2] ?? "") === "#") pitch += 1;
  if ((match[2] ?? "") === "b") pitch -= 1;
  const midi = (Number(match[3] ?? "4") + 1) * 12 + pitch;
  return 440 * Math.pow(2, (midi - 69) / 12);
}

function scheduleTone(output: GainNode, note: string, start: number, duration: number, volume: number, waveform: OscillatorType, context: OfflineAudioContext) {
  const oscillator = context.createOscillator();
  const envelope = context.createGain();
  oscillator.type = waveform;
  oscillator.frequency.setValueAtTime(noteFrequency(note), start);
  envelope.gain.setValueAtTime(0.0001, start);
  envelope.gain.exponentialRampToValueAtTime(volume, start + 0.025);
  envelope.gain.setValueAtTime(volume, Math.max(start + 0.03, start + duration * 0.72));
  envelope.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  oscillator.connect(envelope);
  envelope.connect(output);
  oscillator.start(start);
  oscillator.stop(start + duration + 0.025);
}

function scheduleKick(context: OfflineAudioContext, output: GainNode, start: number) {
  const oscillator = context.createOscillator();
  const envelope = context.createGain();
  oscillator.type = "sine";
  oscillator.frequency.setValueAtTime(105, start);
  oscillator.frequency.exponentialRampToValueAtTime(48, start + 0.13);
  envelope.gain.setValueAtTime(0.18, start);
  envelope.gain.exponentialRampToValueAtTime(0.0001, start + 0.16);
  oscillator.connect(envelope);
  envelope.connect(output);
  oscillator.start(start);
  oscillator.stop(start + 0.18);
}

function toWav(buffer: AudioBuffer): Blob {
  const channels = buffer.numberOfChannels;
  const frames = buffer.length;
  const bytesPerSample = 2;
  const dataBytes = frames * channels * bytesPerSample;
  const output = new ArrayBuffer(44 + dataBytes);
  const view = new DataView(output);
  const writeText = (offset: number, text: string) => {
    for (let i = 0; i < text.length; i++) view.setUint8(offset + i, text.charCodeAt(i));
  };
  writeText(0, "RIFF");
  view.setUint32(4, 36 + dataBytes, true);
  writeText(8, "WAVE");
  writeText(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, channels, true);
  view.setUint32(24, buffer.sampleRate, true);
  view.setUint32(28, buffer.sampleRate * channels * bytesPerSample, true);
  view.setUint16(32, channels * bytesPerSample, true);
  view.setUint16(34, 16, true);
  writeText(36, "data");
  view.setUint32(40, dataBytes, true);
  const channelData = Array.from({ length: channels }, (_, channel) => buffer.getChannelData(channel));
  let offset = 44;
  for (let frame = 0; frame < frames; frame++) {
    for (let channel = 0; channel < channels; channel++) {
      const sample = Math.max(-1, Math.min(1, channelData[channel]?.[frame] ?? 0));
      view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
      offset += bytesPerSample;
    }
  }
  return new Blob([output], { type: "audio/wav" });
}

export async function renderMusicAudio(spec: MusicSpec): Promise<Blob> {
  if (typeof window === "undefined" || typeof window.OfflineAudioContext === "undefined") {
    throw new Error("Este navegador no admite la generación de audio.");
  }
  const sampleRate = 22050;
  const beat = 60 / spec.bpm;
  const beats = Math.max(spec.notes.length, spec.chords.length * 4);
  const duration = Math.min(48, beats * beat + 1);
  const context = new OfflineAudioContext(2, Math.ceil(duration * sampleRate), sampleRate);
  const master = context.createGain();
  master.gain.value = 0.72;
  master.connect(context.destination);

  spec.chords.forEach((chord, index) => {
    const start = index * beat * 4;
    if (start >= duration) return;
    const noteDuration = Math.min(beat * 3.85, duration - start);
    chord.forEach((note) => scheduleTone(master, note, start, noteDuration, 0.035, "sine", context));
    const root = chord[0];
    if (root) scheduleTone(master, root.replace(/[2-6]$/, "2"), start, noteDuration, 0.085, "triangle", context);
  });

  spec.notes.forEach((note, index) => {
    const start = index * beat;
    if (start >= duration) return;
    scheduleTone(master, note, start, Math.min(beat * 0.88, duration - start), 0.16, "triangle", context);
    if (index % 4 === 0) scheduleKick(context, master, start);
  });

  const rendered = await context.startRendering();
  return toWav(rendered);
}
