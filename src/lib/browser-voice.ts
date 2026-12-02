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

export function speakSpanish(text: string, onEnd: () => void, onError: () => void) {
  const speech = window.speechSynthesis;
  if (!speech) { onError(); return; }
  speech.cancel();
  const chunks = spokenText(text).match(/[^.!?\n]+[.!?]?/g) ?? [];
  let index = 0;
  const next = () => {
    const chunk = chunks[index++];
    if (!chunk) { onEnd(); return; }
    const utterance = new SpeechSynthesisUtterance(chunk);
    const voice = chooseSpanishVoice(speech.getVoices());
    if (voice) utterance.voice = voice;
    utterance.lang = voice?.lang ?? "es-PE";
    utterance.pitch = VOICE_PITCH;
    utterance.rate = VOICE_RATE;
    utterance.onend = next;
    utterance.onerror = onError;
    speech.speak(utterance);
  };
  next();
}