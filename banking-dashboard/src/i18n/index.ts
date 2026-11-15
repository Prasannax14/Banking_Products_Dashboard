import { useState, useEffect } from "react";
import en from "./translations/en.json";
import ta from "./translations/ta.json";
import hi from "./translations/hi.json";

export type SupportedLanguage = "en" | "ta" | "hi";

export interface LanguageOption {
  code: SupportedLanguage;
  name: string;
  nativeName: string;
}

export const SUPPORTED_LANGUAGES: LanguageOption[] = [
  { code: "en", name: "English", nativeName: "English" },
  { code: "ta", name: "Tamil", nativeName: "தமிழ்" },
  { code: "hi", name: "Hindi", nativeName: "हिन्दी" },
];

export const translations: Record<SupportedLanguage, Record<string, string>> = {
  en,
  ta,
  hi,
};

let currentLang: SupportedLanguage = "en";
const listeners = new Set<(lang: SupportedLanguage) => void>();

export function getLanguage(): SupportedLanguage {
  return currentLang;
}

export function setLanguage(lang: SupportedLanguage): void {
  if (lang !== "en" && lang !== "ta" && lang !== "hi") return;
  currentLang = lang;

  if (typeof document !== "undefined") {
    document.documentElement.lang = lang;
  }

  if (typeof window !== "undefined") {
    try {
      localStorage.setItem("prasanna_lang", lang);
      const url = new URL(window.location.href);
      if (url.searchParams.get("lang") !== lang) {
        url.searchParams.set("lang", lang);
        window.history.replaceState({}, "", url.toString());
      }
    } catch (_e) {
      // Ignore URL or storage write errors in restricted contexts
    }
  }

  listeners.forEach((fn) => fn(lang));
}

export function subscribeLanguage(fn: (lang: SupportedLanguage) => void): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

export function initLanguage(): SupportedLanguage {
  if (typeof window === "undefined") return "en";
  try {
    const urlParams = new URLSearchParams(window.location.search);
    const urlLang = urlParams.get("lang") as SupportedLanguage;
    if (urlLang === "en" || urlLang === "ta" || urlLang === "hi") {
      setLanguage(urlLang);
      return urlLang;
    }
    const saved = localStorage.getItem("prasanna_lang") as SupportedLanguage;
    if (saved === "en" || saved === "ta" || saved === "hi") {
      setLanguage(saved);
      return saved;
    }
  } catch (_e) {
    // Ignore URL parse errors
  }
  setLanguage("en");
  return "en";
}

/**
 * Pure translation helper.
 * Returns translated string with parameter interpolation ({paramName}).
 * Falls back to English, then to the key itself if not found.
 */
export function t(key: string, params?: Record<string, string | number>): string {
  const dict = translations[currentLang] || translations.en;
  let text = dict[key] ?? translations.en[key] ?? key;

  if (params) {
    for (const [k, v] of Object.entries(params)) {
      text = text.replace(new RegExp(`\\{${k}\\}`, "g"), String(v));
    }
  }
  return text;
}

/**
 * React hook to access translation and active language.
 */
export function useTranslation() {
  const [lang, setLang] = useState<SupportedLanguage>(getLanguage());

  useEffect(() => {
    return subscribeLanguage((newLang) => setLang(newLang));
  }, []);

  return {
    lang,
    setLanguage,
    t: (key: string, params?: Record<string, string | number>) => t(key, params),
  };
}

