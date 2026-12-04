import { recordClientVoiceDiagnostic } from "@/lib/client-error-logs";

export const VOICE_PITCH = 1.10;
export const VOICE_RATE = 1.08;
const LOCALES = ["es-PE", "es-419", "es-US", "es-MX", "es-ES"];

let currentUtterance: SpeechSynthesisUtterance | null = null;
let activeSpeechId = 0;
let speechStartTimer: number | null = null;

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
    const handleVoicesChanged = () => {
      // Android can fire voiceschanged before its voice list is populated.
      if (speech.getVoices().length > 0) finish();
    };
    const timeout = window.setTimeout(finish, 5000);
    speech.addEventListener("voiceschanged", handleVoicesChanged);
    if (speech.getVoices().length) finish();
  });
}

export function speakSpanish(text: string, onEnd: () => void, onError: () => void) {
  const speech = window.speechSynthesis;
  if (!speech) {
    recordClientVoiceDiagnostic("Lectura normal: speechSynthesis no está disponible.", "error");
    onError();
    return;
  }

  recordClientVoiceDiagnostic(`Lectura normal solicitada. textoCaracteres=${text.length}; speaking=${speech.speaking}; pending=${speech.pending}; paused=${speech.paused}`);
  if (speechStartTimer !== null) window.clearTimeout(speechStartTimer);
  speechStartTimer = null;
  const requestId = ++activeSpeechId;
  currentUtterance = null;
  speech.cancel();
  speech.resume();

  const chunks = spokenText(text).match(/[^.!?\n]+[.!?]?/g) ?? [];
  if (!chunks.length) {
    recordClientVoiceDiagnostic("Lectura normal omitida: el texto quedó vacío después de limpiarlo.", "warning");
    onEnd();
    return;
  }

  void waitForVoices(speech).then((voices) => {
    if (requestId !== activeSpeechId) return;
    const voice = chooseSpanishVoice(voices);
    let index = 0;
    let startLogged = false;
    recordClientVoiceDiagnostic(`Voces de lectura cargadas. total=${voices.length}; español=${voices.filter((v) => /^es(?:-|$)/i.test(v.lang)).length}; seleccionada=${voice ? voice.name + " (" + voice.lang + ")" : "automática"}`, voices.length ? "info" : "warning");

    const next = () => {
      if (requestId !== activeSpeechId) return;
      const chunk = chunks[index++];
      if (!chunk) {
        currentUtterance = null;
        if (speechStartTimer !== null) window.clearTimeout(speechStartTimer);
        speechStartTimer = null;
        recordClientVoiceDiagnostic(`Lectura normal finalizada. fragmentos=${chunks.length}; speaking=${speech.speaking}; pending=${speech.pending}`);
        onEnd();
        return;
      }

      const utterance = new SpeechSynthesisUtterance(chunk);
      currentUtterance = utterance;
      if (voice) utterance.voice = voice;
      utterance.lang = voice?.lang ?? "es-PE";
      utterance.pitch = VOICE_PITCH;
      utterance.rate = VOICE_RATE;
      utterance.volume = 1;
      utterance.onstart = () => {
        if (requestId !== activeSpeechId || currentUtterance !== utterance || startLogged) return;
        startLogged = true;
        if (speechStartTimer !== null) window.clearTimeout(speechStartTimer);
        speechStartTimer = null;
        recordClientVoiceDiagnostic(`Lectura normal: el navegador confirmó onstart. voz=${utterance.voice?.lang ?? utterance.lang}`);
      };
      utterance.onend = () => {
        if (requestId !== activeSpeechId || currentUtterance !== utterance) return;
        next();
      };
      utterance.onerror = (event) => {
        if (requestId !== activeSpeechId || currentUtterance !== utterance) return;
        if (speechStartTimer !== null) window.clearTimeout(speechStartTimer);
        speechStartTimer = null;
        recordClientVoiceDiagnostic(`Lectura normal: evento onerror=${event.error}; inicioConfirmado=${startLogged}; speaking=${speech.speaking}; pending=${speech.pending}; paused=${speech.paused}`, event.error === "canceled" || event.error === "interrupted" ? "warning" : "error");
        currentUtterance = null;
        onError();
      };

      try {
        speech.resume();
        speech.speak(utterance);
        speech.resume();
        if (!startLogged && speechStartTimer === null) {
          speechStartTimer = window.setTimeout(() => {
            speechStartTimer = null;
            if (requestId !== activeSpeechId || startLogged) return;
            recordClientVoiceDiagnostic(`Lectura normal: no llegó onstart en 10 segundos. speaking=${speech.speaking}; pending=${speech.pending}; paused=${speech.paused}; voces=${voices.length}; voz=${voice?.lang ?? "automática"}`, "error");
            speech.cancel();
            currentUtterance = null;
            onError();
          }, 10_000);
        }
      } catch (error) {
        recordClientVoiceDiagnostic(`Lectura normal: excepción al llamar speak(): ${error instanceof Error ? error.message : String(error)}`, "error");
        currentUtterance = null;
        onError();
      }
    };

    next();
  }).catch((error) => {
    if (requestId === activeSpeechId) {
      recordClientVoiceDiagnostic(`Lectura normal: fallo al preparar voces: ${error instanceof Error ? error.message : String(error)}`, "error");
      onError();
    }
  });
}

export function unlockSpeech() {
  const speech = typeof window !== "undefined" ? window.speechSynthesis : undefined;
  if (!speech) {
    recordClientVoiceDiagnostic("No se pudo desbloquear la lectura: speechSynthesis no está disponible.", "warning");
    return;
  }
  try {
    speech.getVoices();
    const primer = new SpeechSynthesisUtterance(" ");
    primer.volume = 0;
    primer.lang = "es-PE";
    speech.resume();
    speech.speak(primer);
    recordClientVoiceDiagnostic("Se solicitó desbloquear la síntesis de voz desde una interacción del usuario.");
  } catch (error) {
    recordClientVoiceDiagnostic(`Fallo al desbloquear síntesis: ${error instanceof Error ? error.message : String(error)}`, "warning");
  }
}

export function cancelSpanishSpeech() {
  activeSpeechId += 1;
  currentUtterance = null;
  if (typeof window !== "undefined" && speechStartTimer !== null) {
    window.clearTimeout(speechStartTimer);
    speechStartTimer = null;
  }
  if (typeof window !== "undefined" && window.speechSynthesis) {
    recordClientVoiceDiagnostic(`Lectura cancelada por la aplicación. speaking=${window.speechSynthesis.speaking}; pending=${window.speechSynthesis.pending}`, "warning");
    window.speechSynthesis.cancel();
    window.speechSynthesis.resume();
  }
}
