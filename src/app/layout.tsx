import type { Metadata, Viewport } from "next";
import { cookies, headers } from "next/headers";
import { Plus_Jakarta_Sans, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { I18nProvider } from "@/components/providers/I18nProvider";
import { AuthProvider } from "@/components/providers/AuthProvider";
import { AppShell } from "@/components/layout/AppShell";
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

export const metadata: Metadata = {
  title: "U-Market 优市 — C2C USDT Escrow Marketplace",
  description:
    "Peer-to-peer marketplace for physical and digital goods paid in USDT across TRC-20, BSC, Polygon, and ERC-20 with platform escrow.",
  manifest: "/manifest.json",
  icons: {
    icon: "/icon.svg",
  },
};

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
  const cookieStore = await cookies();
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
          <AuthProvider>
            <AppShell>{children}</AppShell>
          </AuthProvider>
        </I18nProvider>
      </body>
    </html>
  );
}
