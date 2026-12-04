import { recordClientVoiceDiagnostic } from "@/lib/client-error-logs";

export const VOICE_PITCH = 1.10;
export const VOICE_RATE = 1.08;
const LOCALES = ["es-PE", "es-419", "es-US", "es-MX", "es-ES"];

// Keep the active utterance strongly referenced while Chrome is speaking.
let currentUtterance: SpeechSynthesisUtterance | null = null;
let activeSpeechId = 0;

export function chooseSpanishVoice<T extends { lang: string; name: string }>(voices: T[]): T | undefined {
  const spanish = voices.filter((v) => /^es(?:-|$)/i.test(v.lang));
  const masculine = spanish.filter((v) => /male|masculin|diego|jorge|pablo|carlos|miguel|juan|raul|raúl|antonio|andres|andrés|alvaro|álvaro/i.test(v.name) && !/female/i.test(v.name));
  const candidates = masculine.length ? masculine : spanish;
  return [...candidates].sort((a, b) => {
    const score = (v: T) => { const i = LOCALES.findIndex((lang) => lang.toLowerCase() === v.lang.toLowerCase()); return i < 0 ? LOCALES.length : i; };
    return score(a) - score(b);
  })[0];
}

export function spokenText(text: string) {
  return text.replace(/```[\s\S]*?```/g, " ").replace(/!\[[^\]]*\]\([^)]*\)/g, " ").replace(/\[([^\]]*)\]\([^)]*\)/g, "$1").replace(/【[^】]*】/g, "").replace(/[*#_`>]/g, "").replace(/[\p{Extended_Pictographic}\uFE0F\u200D\u{1F1E6}-\u{1F1FF}]/gu, " ").replace(/[#*0-9]\uFE0F?\u20E3/gu, " ").replace(/\s{2,}/g, " ").trim();
}

function waitForVoices(speech: SpeechSynthesis): Promise<SpeechSynthesisVoice[]> {
  const available = speech.getVoices();
  if (available.length) return Promise.resolve(available);

  return new Promise((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timeout);
      speech.removeEventListener("voiceschanged", handleVoicesChanged);
      resolve(speech.getVoices());
    };
    const handleVoicesChanged = () => finish();
    const timeout = window.setTimeout(finish, 1500);
    speech.addEventListener("voiceschanged", handleVoicesChanged);
    // Some Android/Chrome builds populate the list shortly after the first read
    // without reliably dispatching voiceschanged.
    if (speech.getVoices().length) finish();
  });
}

export function speakSpanish(text: string, onEnd: () => void, onError: () => void) {
  const speech = window.speechSynthesis;
  if (!speech) { recordClientVoiceDiagnostic("Lectura normal: speechSynthesis no está disponible.", "error"); onError(); return; }
  recordClientVoiceDiagnostic(`Lectura normal solicitada. textoCaracteres=${text.length}; speaking=${speech.speaking}; pending=${speech.pending}; paused=${speech.paused}`);

  const requestId = ++activeSpeechId;
  currentUtterance = null;
  speech.cancel();
  // Chrome on Android can retain a paused synthesis state after cancel().
  speech.resume();

  const chunks = spokenText(text).match(/[^.!?\n]+[.!?]?/g) ?? [];
  if (!chunks.length) { onEnd(); return; }

  void waitForVoices(speech).then((voices) => {
    if (requestId !== activeSpeechId) return;
    const voice = chooseSpanishVoice(voices);
    let index = 0;

    const next = () => {
      if (requestId !== activeSpeechId) return;
      const chunk = chunks[index++];
      if (!chunk) {
        currentUtterance = null;
        onEnd();
        return;
      }

      const utterance = new SpeechSynthesisUtterance(chunk);
      currentUtterance = utterance;
      if (voice) utterance.voice = voice;
      utterance.lang = voice?.lang ?? "es-PE";
      utterance.pitch = VOICE_PITCH;
      utterance.rate = VOICE_RATE;
      utterance.volume = 1; // Maximum browser synthesis volume; device media volume remains user-controlled.
      utterance.onend = () => {
        if (requestId !== activeSpeechId || currentUtterance !== utterance) return;
        next();
      };
      utterance.onerror = () => {
        if (requestId !== activeSpeechId || currentUtterance !== utterance) return;
        currentUtterance = null;
        onError();
      };

      speech.resume();
      speech.speak(utterance);
      // Calling resume after enqueue also works around Chrome's paused-queue bug.
      speech.resume();
    };

    next();
  }).catch(() => {
    if (requestId === activeSpeechId) onError();
  });
}

/**
 * Mobile Chrome/Safari only allow speech that was first started inside a tap.
 * Call this from the mic button tap so later answers (which arrive after async
 * network work, outside the gesture) are allowed to play.
 */
export function unlockSpeech() {
  const speech = typeof window !== "undefined" ? window.speechSynthesis : undefined;
  if (!speech) return;
  try {
    speech.getVoices();
    const primer = new SpeechSynthesisUtterance(" ");
    primer.volume = 0;
    primer.lang = "es-PE";
    speech.resume();
    speech.speak(primer);
  } catch { /* ignore: unlocking is best effort */ }
}

/** Cancel speech owned by the current call and invalidate any pending voice lookup. */
export function cancelSpanishSpeech() {
  activeSpeechId += 1;
  currentUtterance = null;
  if (typeof window !== "undefined" && window.speechSynthesis) {
    window.speechSynthesis.cancel();
    window.speechSynthesis.resume();
  }
}
