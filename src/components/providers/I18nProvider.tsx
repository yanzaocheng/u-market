"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import {
  LOCALE_COOKIE_NAME,
  LOCALE_META,
  type Locale,
} from "@/lib/i18n/config";
import {
  getDictionary,
  translateCategory,
  localizeProductContent,
  formatLocalizedDateTime,
} from "@/lib/i18n";
import type { Dictionary } from "@/lib/i18n/dictionaries/zh";

interface I18nContextValue {
  locale: Locale;
  setLocale: (next: Locale) => void;
  toggleLocale: () => void;
  dict: Dictionary;
  tCategory: (slug: string, fallbackName: string) => string;
  localizeProduct: (
    title: string,
    description?: string
  ) => { title: string; description: string };
  formatDateTime: (iso: string) => string;
}

const I18nContext = createContext<I18nContextValue | null>(null);

export function I18nProvider({
  initialLocale,
  children,
}: {
  initialLocale: Locale;
  children: React.ReactNode;
}) {
  const [locale, setLocaleState] = useState<Locale>(initialLocale);

  const setLocale = useCallback((next: Locale) => {
    setLocaleState(next);
    if (typeof document !== "undefined") {
      document.documentElement.lang = LOCALE_META[next].htmlLang;
      document.cookie = `${LOCALE_COOKIE_NAME}=${next}; path=/; max-age=31536000; SameSite=Lax`;
    }
    if (typeof window !== "undefined") {
      try {
        window.localStorage.setItem(LOCALE_COOKIE_NAME, next);
      } catch {
        // ignore storage errors
      }
    }
  }, []);

  useEffect(() => {
    document.documentElement.lang = LOCALE_META[locale].htmlLang;
  }, [locale]);

  const toggleLocale = useCallback(() => {
    setLocale(locale === "zh" ? "en" : "zh");
  }, [locale, setLocale]);

  const value = useMemo<I18nContextValue>(() => {
    const dict = getDictionary(locale);
    return {
      locale,
      setLocale,
      toggleLocale,
      dict,
      tCategory: (slug: string, fallbackName: string) =>
        translateCategory(locale, slug, fallbackName),
      localizeProduct: (title: string, description?: string) =>
        localizeProductContent(locale, title, description),
      formatDateTime: (iso: string) => formatLocalizedDateTime(iso, locale),
    };
  }, [locale, setLocale, toggleLocale]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error("useI18n must be used inside I18nProvider");
  return ctx;
}
