export const SUPPORTED_LOCALES = ["zh", "en"] as const;
export type Locale = (typeof SUPPORTED_LOCALES)[number];

export const DEFAULT_LOCALE: Locale = "zh";
export const LOCALE_COOKIE_NAME = "umarket_locale";

export const LOCALE_META: Record<
  Locale,
  { name: string; shortLabel: string; htmlLang: string; dateLocale: string }
> = {
  zh: {
    name: "简体中文",
    shortLabel: "中文",
    htmlLang: "zh-CN",
    dateLocale: "zh-CN",
  },
  en: {
    name: "English",
    shortLabel: "EN",
    htmlLang: "en",
    dateLocale: "en-US",
  },
};

export function normalizeLocale(value: string | null | undefined): Locale {
  if (!value) return DEFAULT_LOCALE;
  const lower = value.toLowerCase().trim();
  if (lower.startsWith("en")) return "en";
  if (lower.startsWith("zh")) return "zh";
  return DEFAULT_LOCALE;
}
