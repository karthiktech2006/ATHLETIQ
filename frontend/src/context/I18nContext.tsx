import { createContext, useContext, useState, type ReactNode } from "react";
import { TRANSLATIONS } from "@/i18n/translations";
import type { SupportedLanguage } from "@/types/auth";

interface I18nContextValue {
  language: SupportedLanguage;
  setLanguage: (lang: SupportedLanguage) => void;
  t: (typeof TRANSLATIONS)["en"];
}

const I18nContext = createContext<I18nContextValue | null>(null);

const LANG_KEY = "athletiq_language";

export function I18nProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<SupportedLanguage>(() => {
    const saved = localStorage.getItem(LANG_KEY) as SupportedLanguage | null;
    return saved && saved in TRANSLATIONS ? saved : "en";
  });

  const setLanguage = (lang: SupportedLanguage) => {
    localStorage.setItem(LANG_KEY, lang);
    setLanguageState(lang);
  };

  return (
    <I18nContext.Provider
      value={{ language, setLanguage, t: TRANSLATIONS[language] }}
    >
      {children}
    </I18nContext.Provider>
  );
}

export function useI18n() {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    throw new Error("useI18n must be used within I18nProvider");
  }
  return ctx;
}
