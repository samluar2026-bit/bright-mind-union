export const VOICE_PITCH = 1.10;
export const VOICE_RATE = 1.08;
const LOCALES = ["es-PE", "es-419", "es-US", "es-MX", "es-ES"];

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
  return text.replace(/```[\s\S]*?```/g, " ").replace(/!\[[^\]]*\]\([^)]*\)/g, " ").replace(/\[([^\]]*)\]\([^)]*\)/g, "$1").replace(/【[^】]*】/g, "").replace(/[*#_`>]/g, "").trim();
}

/** Speaks Spanish with the browser's speech engine, waiting for Android/Chrome voices to load. */
export async function speakSpanish(text: string, onEnd: () => void, onError: () => void) {
  const speech = window.speechSynthesis;
  if (!speech) { onError(); return; }

  const clean = spokenText(text);
  const chunks = clean.match(/[^.!?\n]+[.!?]?/g) ?? [];
  if (!chunks.length) { onEnd(); return; }

  // On some mobile browsers the voice list is empty until the voiceschanged event fires.
  let voices = speech.getVoices();
  if (!voices.length) {
    await new Promise<void>((resolve) => {
      let settled = false;
      const finish = () => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timer);
        speech.removeEventListener("voiceschanged", loadVoices);
        resolve();
      };
      const loadVoices = () => {
        voices = speech.getVoices();
        if (voices.length) finish();
      };
      const timer = window.setTimeout(finish, 1500);
      speech.addEventListener("voiceschanged", loadVoices);
      // Recheck after subscribing to avoid missing an event between getVoices and listener setup.
      loadVoices();
    });
    voices = speech.getVoices();
  }

  speech.cancel();
  speech.resume();
  let index = 0;
  let settled = false;
  const fail = () => {
    if (settled) return;
    settled = true;
    onError();
  };
  const finish = () => {
    if (settled) return;
    settled = true;
    onEnd();
  };
  const next = () => {
    if (settled) return;
    const chunk = chunks[index++];
    if (!chunk) { finish(); return; }
    const utterance = new SpeechSynthesisUtterance(chunk.trim());
    const voice = chooseSpanishVoice(voices);
    if (voice) utterance.voice = voice;
    utterance.lang = voice?.lang ?? "es-PE";
    utterance.pitch = VOICE_PITCH;
    utterance.rate = VOICE_RATE;
    utterance.onend = next;
    utterance.onerror = fail;
    speech.speak(utterance);
    // Android Chrome can leave speech paused after cancel(), even for a new utterance.
    speech.resume();
  };
  next();
}
