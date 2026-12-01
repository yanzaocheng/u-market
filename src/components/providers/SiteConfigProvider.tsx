"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import {
  DEFAULT_SITE_CONFIG,
  type PublicSiteConfig,
} from "@/lib/platform-config";
import { useI18n } from "@/components/providers/I18nProvider";

interface SiteConfigContextValue {
  site: PublicSiteConfig;
  setSite: (next: PublicSiteConfig) => void;
  refreshSiteConfig: () => Promise<void>;
}

const SiteConfigContext = createContext<SiteConfigContextValue | null>(null);

export function SiteConfigProvider({
  initialSite,
  children,
}: {
  initialSite: PublicSiteConfig;
  children: React.ReactNode;
}) {
  const { locale } = useI18n();
  const [site, setSite] = useState<PublicSiteConfig>(initialSite);

  const refreshSiteConfig = useCallback(async () => {
    try {
      const res = await fetch("/api/site-config", { cache: "no-store" });
      if (res.ok) {
        const json = await res.json();
        if (json.site) setSite(json.site);
      }
    } catch {
      // ignore network error
    }
  }, []);

  useEffect(() => {
    const name = locale === "en" ? site.siteNameEn : site.siteNameZh;
    const sub = locale === "en" ? site.siteSubEn : site.siteSubZh;
    const tagline = locale === "en" ? site.siteTaglineEn : site.siteTaglineZh;
    const prefix = sub ? `${name} · ${sub}` : name;
    document.title = tagline ? `${prefix} — ${tagline}` : prefix;
  }, [site, locale]);

  return (
    <SiteConfigContext.Provider value={{ site, setSite, refreshSiteConfig }}>
      {children}
    </SiteConfigContext.Provider>
  );
}

export function useSiteConfig() {
  const ctx = useContext(SiteConfigContext);
  if (!ctx) {
    return {
      site: DEFAULT_SITE_CONFIG,
      setSite: () => {},
      refreshSiteConfig: async () => {},
    };
  }
  return ctx;
}
