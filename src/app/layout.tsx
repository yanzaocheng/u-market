import type { Metadata, Viewport } from "next";
import { cookies, headers } from "next/headers";
import { Plus_Jakarta_Sans, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { I18nProvider } from "@/components/providers/I18nProvider";
import { SiteConfigProvider } from "@/components/providers/SiteConfigProvider";
import { AuthProvider } from "@/components/providers/AuthProvider";
import { AppShell } from "@/components/layout/AppShell";
import { getPublicSiteConfig } from "@/lib/platform-config";
import {
  LOCALE_COOKIE_NAME,
  LOCALE_META,
  normalizeLocale,
  type Locale,
} from "@/lib/i18n/config";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-sans",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-mono",
  display: "swap",
});

export async function generateMetadata(): Promise<Metadata> {
  const site = await getPublicSiteConfig();
  const titlePrefix = site.siteSubZh
    ? `${site.siteNameZh} · ${site.siteSubZh}`
    : site.siteNameZh;
  const iconHref = site.siteLogoUrl || "/logo-freefish.png";

  return {
    title: `${titlePrefix} — ${site.siteTaglineZh}`,
    description: `${site.siteTaglineZh} | ${site.siteTaglineEn}`,
    manifest: "/manifest.json",
    icons: {
      icon: iconHref,
      apple: iconHref,
    },
  };
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  viewportFit: "cover",
  themeColor: "#ea580c",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const [cookieStore, siteConfig] = await Promise.all([
    cookies(),
    getPublicSiteConfig(),
  ]);
  const cookieLocale = cookieStore.get(LOCALE_COOKIE_NAME)?.value;

  let initialLocale: Locale;
  if (cookieLocale) {
    initialLocale = normalizeLocale(cookieLocale);
  } else {
    const hdrs = await headers();
    const acceptLang = hdrs.get("accept-language");
    initialLocale = acceptLang?.toLowerCase().startsWith("en") ? "en" : "zh";
  }

  return (
    <html
      lang={LOCALE_META[initialLocale].htmlLang}
      className={`${plusJakarta.variable} ${jetbrainsMono.variable}`}
    >
      <body>
        <I18nProvider initialLocale={initialLocale}>
          <SiteConfigProvider initialSite={siteConfig}>
            <AuthProvider>
              <AppShell>{children}</AppShell>
            </AuthProvider>
          </SiteConfigProvider>
        </I18nProvider>
      </body>
    </html>
  );
}
