export type ClientErrorLog = {
  id: string;
  timestamp: string;
  kind: "JavaScript" | "Promesa" | "Consola" | "HTTP" | "Voz";
  message: string;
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

function readLogs(): ClientErrorLog[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]");
    return Array.isArray(parsed) ? parsed as ClientErrorLog[] : [];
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

export function recordClientVoiceDiagnostic(message: string) {
  if (typeof window === "undefined") return;
  writeLog({
    kind: "Voz",
    message: clean(message),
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

export function startClientErrorCapture() {
  if (started || typeof window === "undefined") return;
  started = true;

  window.addEventListener("error", (event) => {
    writeLog({
      kind: "JavaScript",
      message: clean(event.error ?? event.message),
      location: safeLocation(event.filename),
    });
  });

  window.addEventListener("unhandledrejection", (event) => {
    writeLog({
      kind: "Promesa",
      message: clean(event.reason),
      location: window.location.pathname,
    });
  });

  const originalConsoleError = console.error.bind(console);
  console.error = (...args: unknown[]) => {
    try {
      const message = args.map((arg) => clean(arg)).filter(Boolean).join(" | ");
      writeLog({ kind: "Consola", message: message || "console.error ejecutado", location: window.location.pathname });
    } catch {
      // Ignore diagnostic failures.
    }
    originalConsoleError(...args);
  };

  const originalFetch = window.fetch.bind(window);
  window.fetch = async (...args: Parameters<typeof fetch>) => {
    const requestUrl = args[0] instanceof Request ? args[0].url : String(args[0]);
    let response: Response;
    try {
      response = await originalFetch(...args);
    } catch (error) {
      const isSameOrigin = (() => {
        try { return new URL(requestUrl, window.location.origin).origin === window.location.origin; }
        catch { return false; }
      })();
      if (isSameOrigin) {
        writeLog({
          kind: "HTTP",
          message: "La solicitud de red falló: " + clean(error),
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
        writeLog({
          kind: "HTTP",
          message: `La solicitud respondió HTTP ${response.status}${response.statusText ? " " + response.statusText : ""}`,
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
