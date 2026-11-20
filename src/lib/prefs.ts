import { useEffect, useState } from "react";

export type Prefs = { model: string; temperature: number; language: string; webSearch: boolean };
const DEFAULTS: Prefs = { model: "auto", temperature: 0.7, language: "auto", webSearch: false };
const KEY = "pai-prefs";

export function readPrefs(): Prefs {
  if (typeof window === "undefined") return DEFAULTS;
  try {
    return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) ?? "{}") };
  } catch {
    return DEFAULTS;
  }
}

export function usePrefs() {
  const [prefs, setPrefs] = useState<Prefs>(DEFAULTS);
  useEffect(() => setPrefs(readPrefs()), []);
  const update = (p: Partial<Prefs>) =>
    setPrefs((prev) => {
      const next = { ...prev, ...p };
      try {
        localStorage.setItem(KEY, JSON.stringify(next));
      } catch {
        /* ignore */
      }
      return next;
    });
  return [prefs, update] as const;
}

export const LANGUAGES = ["auto", "Español", "English", "Français", "Português", "Deutsch", "Italiano", "中文", "日本語", "العربية", "Русский"];

export const MODEL_LABELS: Record<string, string> = {
  auto: "Automático (recomendado)",
  "openai/gpt-oss-20b": "GPT-OSS 20B · rápido",
  "openai/gpt-oss-120b": "GPT-OSS 120B · potente",
  "llama-3.3-70b-versatile": "Llama 3.3 70B",
  "llama-3.1-8b-instant": "Llama 3.1 8B · instantáneo",
  "qwen/qwen3.8-27b": "Qwen 3.8 27B · visión",
};
