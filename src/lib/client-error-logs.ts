export type ClientErrorLevel = "info" | "warning" | "error";

export type ClientErrorLog = {
  id: string;
  timestamp: string;
  kind: "JavaScript" | "Promesa" | "Consola" | "HTTP" | "Voz" | "Sistema" | "IA" | "Memoria";
  level: ClientErrorLevel;
  message: string;
  reason?: string;
  operation?: string;
  durationMs?: number;
  code?: string;
  location: string;
  route: string;
};

const STORAGE_KEY = "powerful-ai-client-error-logs";
const CHANGE_EVENT = "powerful-ai-error-logs-changed";
const MAX_LOGS = 150;

function clean(value: unknown): string {
  const raw = value instanceof Error ? value.message : typeof value === "string" ? value : "Error sin mensaje";
  return raw
    .replace(/Bearer\s+[A-Za-z0-9._~-]+/gi, "Bearer [oculto]")
    .replace(/\b(sk-[A-Za-z0-9_-]{8,})\b/g, "[clave oculta]")
    .replace(/\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\b/g, "[token oculto]")
    .replace(/https?:\/\/[^\s"'<>]+/gi, (url) => {
      try {
        const parsed = new URL(url);
        return parsed.origin + parsed.pathname;
      } catch {
        return "[URL omitida]";
      }
    })
    .slice(0, 1200);
}

function inferReason(message: string): string | undefined {
  const value = message.toLowerCase();
  if (value.includes("failed to fetch") || value.includes("load failed")) {
    return navigator.onLine
      ? "El navegador no recibió una respuesta. Puede ser una interrupción de red, un servidor inaccesible o un bloqueo del navegador; este registro no permite distinguir cuál."
      : "El navegador indica que no hay conexión a Internet.";
  }
  if (value.includes("signal is aborted") || value.includes("aborterror") || value.includes("aborted")) {
    return "La señal AbortSignal canceló la solicitud. A menudo ocurre al cerrar o cambiar de vista, iniciar otra solicitud o detener la generación; por sí sola no demuestra un fallo del servidor. Comprueba si existe un error de la operación que la inició.";
  }
  if (value.includes("http 401") || value.includes("unauthorized")) return "La sesión puede haber caducado o la solicitud no llevaba una autenticación válida.";
  if (value.includes("http 403") || value.includes("forbidden")) return "El servidor rechazó el acceso por permisos o autorización.";
  if (value.includes("http 404")) return "La ruta solicitada no existe o no está disponible en este despliegue.";
  if (value.includes("http 429")) return "El servicio aplicó un límite de solicitudes o de uso.";
  if (/http 5\d\d/.test(value)) return "El servidor o un servicio intermedio devolvió un error.";
  if (value.includes("notallowederror") || value.includes("permission denied")) return "El navegador o el sistema no concedió el permiso solicitado.";
  if (value.includes("notfounderror")) return "No se encontró el dispositivo o recurso solicitado.";
  if (value.includes("notreadableerror")) return "El dispositivo existe, pero el navegador no pudo acceder a él; puede estar ocupado o bloqueado.";
  if (value.includes("speechsynthesis no está disponible")) return "Este navegador no ofrece la API de síntesis de voz.";
  if (value.includes("mediarecorder") && value.includes("no disponible")) return "Este navegador no ofrece la API necesaria para grabar audio.";
  if (value.includes("no llegó onstart") || value.includes("onstart")) return "El motor de voz no confirmó el inicio de la reproducción.";
  if (value.includes("vocespañol=0") || value.includes("voces español=0")) return "El navegador no está exponiendo ninguna voz española. Aunque haya voces de otros idiomas, la lectura en español puede usar una voz automática o no sonar correctamente; revisa el motor de texto a voz y sus idiomas instalados en Android.";
  if (value.includes("voces=0") || value.includes("voces disponibles=0") || value.includes("no se pudieron cargar las voces")) return "El navegador todavía no entregó voces al sistema de síntesis.";
  if (value.includes("network")) return "El motor o servicio informó un problema de red.";
  return undefined;
}

function readLogs(): ClientErrorLog[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]");
    return Array.isArray(parsed) ? (parsed as ClientErrorLog[]).map((entry) => ({ ...entry, level: entry.level ?? "error" })) : [];
  } catch {
    return [];
  }
}

function writeLog(entry: Omit<ClientErrorLog, "id" | "timestamp" | "route">) {
  try {
    const logs = readLogs();
    logs.unshift({
      ...entry,
      id: typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(36).slice(2),
      timestamp: new Date().toISOString(),
      route: window.location.pathname,
    });
    localStorage.setItem(STORAGE_KEY, JSON.stringify(logs.slice(0, MAX_LOGS)));
    window.dispatchEvent(new Event(CHANGE_EVENT));
  } catch {
    // Diagnostics must never interrupt the application.
  }
}

export function recordAiOperationDiagnostic(args: {
  operation: string;
  state: "started" | "completed" | "failed" | "stalled" | "warning";
  durationMs?: number;
  reason?: string;
  code?: string;
  location?: string;
}) {
  if (typeof window === "undefined") return;
  const labels = { started: "iniciada", completed: "completada", failed: "falló", stalled: "sin respuesta", warning: "advertencia" } as const;
  const level: ClientErrorLevel = args.state === "failed" ? "error" : args.state === "stalled" || args.state === "warning" ? "warning" : "info";
  const details = [
    clean(args.operation) + ": " + labels[args.state],
    args.code ? "código=" + clean(args.code) : "",
    typeof args.durationMs === "number" ? "duración=" + Math.max(0, Math.round(args.durationMs)) + " ms" : "",
  ].filter(Boolean).join(" · ");
  writeLog({
    kind: "IA",
    level,
    message: clean(details),
    reason: args.reason ? clean(args.reason) : undefined,
    operation: clean(args.operation),
    durationMs: args.durationMs,
    code: args.code ? clean(args.code) : undefined,
    location: safeLocation(args.location),
  });
}


export function recordClientMemoryDiagnostic(args: {
  operation: string;
  level: ClientErrorLevel;
  message: string;
  reason?: string;
  code?: string;
}) {
  if (typeof window === "undefined") return;
  const safeMessage = clean(args.message);
  const safeCode = args.code ? clean(args.code) : undefined;
  writeLog({
    kind: "Memoria",
    level: args.level,
    message: safeMessage,
    reason: args.reason ? clean(args.reason) : inferReason(safeMessage),
    operation: clean(args.operation),
    code: safeCode,
    location: window.location.pathname,
  });
}

export function recordClientVoiceDiagnostic(message: string, level?: ClientErrorLevel) {
  if (typeof window === "undefined") return;
  const safeMessage = clean(message);
  const inferredLevel = level ?? (/error|fallo|no llegó|no disponible|excepción|no se pudo|sin permiso/i.test(safeMessage) ? "error" : "info");
  writeLog({
    kind: "Voz",
    level: inferredLevel,
    message: safeMessage,
    reason: inferReason(safeMessage),
    location: window.location.pathname,
  });
}

export function recordClientNetworkDiagnostic(message: string, level: ClientErrorLevel = "error", location?: string) {
  if (typeof window === "undefined") return;
  const safeMessage = clean(message);
  writeLog({
    kind: "HTTP",
    level,
    message: safeMessage,
    reason: inferReason(safeMessage),
    location: safeLocation(location),
  });
}

export function recordClientSystemDiagnostic(message: string, level: ClientErrorLevel = "info") {
  if (typeof window === "undefined") return;
  const safeMessage = clean(message);
  writeLog({
    kind: "Sistema",
    level,
    message: safeMessage,
    reason: inferReason(safeMessage),
    location: window.location.pathname,
  });
}

function safeLocation(value?: string): string {
  if (!value) return window.location.pathname;
  try {
    const url = new URL(value, window.location.origin);
    return url.origin === window.location.origin ? url.pathname : url.hostname + url.pathname;
  } catch {
    return "Ubicación no disponible";
  }
}

let started = false;

function runPassiveDiagnostics() {
  const speechAvailable = "speechSynthesis" in window && typeof SpeechSynthesisUtterance !== "undefined";
  const mediaRecorderAvailable = typeof MediaRecorder !== "undefined";
  const microphoneAvailable = Boolean(navigator.mediaDevices?.getUserMedia);
  const audioContextAvailable = typeof AudioContext !== "undefined";
  let voices: SpeechSynthesisVoice[] = [];
  try {
    if (speechAvailable) voices = window.speechSynthesis.getVoices();
  } catch {
    recordClientVoiceDiagnostic("El navegador expuso speechSynthesis, pero getVoices() lanzó una excepción.", "warning");
  }
  const spanishVoices = voices.filter((voice) => /^es(?:-|$)/i.test(voice.lang));
  const voiceLanguages = [...new Set(voices.map((voice) => voice.lang).filter(Boolean))].slice(0, 12).join(",") || "ninguno";

  recordClientSystemDiagnostic(
    `Comprobación automática silenciosa: speechSynthesis=${speechAvailable}; voces=${voices.length}; vocesEspañol=${spanishVoices.length}; idiomasVoz=${voiceLanguages}; MediaRecorder=${mediaRecorderAvailable}; getUserMedia=${microphoneAvailable}; AudioContext=${audioContextAvailable}; conexión=${navigator.onLine ? "online" : "offline"}`,
    speechAvailable && mediaRecorderAvailable && microphoneAvailable && audioContextAvailable ? "info" : "warning",
  );

  if (navigator.permissions?.query) {
    void navigator.permissions.query({ name: "microphone" as PermissionName })
      .then((permission) => recordClientSystemDiagnostic(`Permiso de micrófono consultado sin solicitar acceso. estado=${permission.state}`, permission.state === "denied" ? "warning" : "info"))
      .catch(() => recordClientSystemDiagnostic("El navegador no permite consultar el estado del permiso de micrófono.", "info"));
  }

  if (speechAvailable && voices.length === 0) {
    const handleVoicesChanged = () => {
      const updated = window.speechSynthesis.getVoices();
      const spanishCount = updated.filter((voice) => /^es(?:-|$)/i.test(voice.lang)).length;
      const languages = [...new Set(updated.map((voice) => voice.lang).filter(Boolean))].slice(0, 12).join(",") || "ninguno";
      recordClientVoiceDiagnostic(
        `Evento voiceschanged: voces=${updated.length}; vocesEspañol=${spanishCount}; idiomas=${languages}`,
        spanishCount ? "info" : "warning",
      );
      if (updated.length) window.speechSynthesis.removeEventListener("voiceschanged", handleVoicesChanged);
    };
    window.speechSynthesis.addEventListener("voiceschanged", handleVoicesChanged);
    window.setTimeout(() => window.speechSynthesis.removeEventListener("voiceschanged", handleVoicesChanged), 8000);
  }
}

export function startClientErrorCapture() {
  if (started || typeof window === "undefined") return;
  started = true;
  runPassiveDiagnostics();

  window.addEventListener("online", () => recordClientSystemDiagnostic("La conexión del navegador volvió a estar disponible."));
  window.addEventListener("offline", () => recordClientSystemDiagnostic("El navegador detectó que se perdió la conexión.", "warning"));

  window.addEventListener("error", (event) => {
    const message = clean(event.error ?? event.message);
    writeLog({
      kind: "JavaScript",
      level: "error",
      message,
      reason: inferReason(message),
      location: safeLocation(event.filename),
    });
  });

  window.addEventListener("unhandledrejection", (event) => {
    const message = clean(event.reason);
    writeLog({
      kind: "Promesa",
      level: "error",
      message,
      reason: inferReason(message),
      location: window.location.pathname,
    });
  });

  const originalConsoleError = console.error.bind(console);
  console.error = (...args: unknown[]) => {
    try {
      const message = args.map((arg) => clean(arg)).filter(Boolean).join(" | ");
      writeLog({ kind: "Consola", level: "error", message: message || "console.error ejecutado", reason: inferReason(message), location: window.location.pathname });
    } catch {
      // Ignore diagnostic failures.
    }
    originalConsoleError(...args);
  };

  const originalFetch = window.fetch.bind(window);
  window.fetch = async (...args: Parameters<typeof fetch>) => {
    const request = args[0] instanceof Request ? args[0] : null;
    const requestUrl = request?.url ?? String(args[0]);
    const method = (args[1]?.method ?? request?.method ?? "GET").toUpperCase();
    const requestSignal = args[1]?.signal ?? request?.signal;
    const startedAt = performance.now();
    let response: Response;
    try {
      response = await originalFetch(...args);
    } catch (error) {
      const isSameOrigin = (() => {
        try { return new URL(requestUrl, window.location.origin).origin === window.location.origin; }
        catch { return false; }
      })();
      if (isSameOrigin) {
        const message = clean(error);
        const cancelled = Boolean(requestSignal?.aborted) || (error instanceof DOMException && error.name === "AbortError") || /abort|aborted|cancelled/i.test(message);
        const detail = `La solicitud de red ${cancelled ? "fue cancelada" : "falló"}: ${message}. método=${method}; duraciónMs=${Math.round(performance.now() - startedAt)}; conexión=${navigator.onLine ? "online" : "offline"}`;
        writeLog({
          kind: "HTTP",
          // An AbortSignal cancellation is often an intentional user/navigation action.
          // A separate operation-level diagnostic records genuine timeouts or failures.
          level: cancelled ? "info" : "error",
          message: detail,
          reason: inferReason(detail),
          location: safeLocation(requestUrl),
        });
      }
      throw error;
    }
    if (!response.ok) {
      const isSameOrigin = (() => {
        try { return new URL(requestUrl, window.location.origin).origin === window.location.origin; }
        catch { return false; }
      })();
      if (isSameOrigin) {
        const detail = `HTTP ${response.status}${response.statusText ? " " + response.statusText : ""}; método=${method}; duraciónMs=${Math.round(performance.now() - startedAt)}`;
        writeLog({
          kind: "HTTP",
          level: response.status >= 500 || response.status === 429 ? "error" : "warning",
          message: detail,
          reason: inferReason(detail),
          location: safeLocation(requestUrl),
        });
      }
    }
    return response;
  };
}

export function getClientErrorLogs(): ClientErrorLog[] {
  return typeof window === "undefined" ? [] : readLogs();
}

export function clearClientErrorLogs() {
  if (typeof window === "undefined") return;
  try {
    localStorage.removeItem(STORAGE_KEY);
    window.dispatchEvent(new Event(CHANGE_EVENT));
  } catch {
    // Ignore storage errors.
  }
}

export function subscribeToClientErrorLogs(callback: () => void) {
  if (typeof window === "undefined") return () => undefined;
  window.addEventListener(CHANGE_EVENT, callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(CHANGE_EVENT, callback);
    window.removeEventListener("storage", callback);
  };
}
