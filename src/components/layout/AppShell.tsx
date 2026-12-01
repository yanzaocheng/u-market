"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Search,
  ShoppingBag,
  Plus,
  Home,
  ClipboardList,
  User,
  LogOut,
  Globe,
  MessageSquare,
  ShieldCheck,
} from "lucide-react";
import { useAuth } from "@/components/providers/AuthProvider";
import { useI18n } from "@/components/providers/I18nProvider";
import { useSiteConfig } from "@/components/providers/SiteConfigProvider";

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, cartCount, unreadChatCount, logout } = useAuth();
  const { locale, toggleLocale, dict } = useI18n();
  const { site } = useSiteConfig();
  const [searchInput, setSearchInput] = useState("");
  const isAdmin = user?.role === "ADMIN";

  const brandName = locale === "en" ? site.siteNameEn : site.siteNameZh;
  const brandSub = locale === "en" ? site.siteSubEn : site.siteSubZh;
  const brandTagline = locale === "en" ? site.siteTaglineEn : site.siteTaglineZh;
  const siteNotice = locale === "en" ? site.siteNoticeEn : site.siteNoticeZh;
  const logoSrc = site.siteLogoUrl || "/logo-freefish.png";

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchInput.trim();
    router.push(q ? `/?q=${encodeURIComponent(q)}` : "/");
  };

  const hideMobileBottomNav =
    pathname.startsWith("/products/") || pathname.startsWith("/auth/");

  return (
    <div className="min-h-[100dvh] flex flex-col bg-[#faf9f7] text-zinc-900">
      {/* Optional Global Site Announcement Banner */}
      {siteNotice && (
        <div className="bg-orange-600 text-white text-xs py-1.5 px-4 text-center font-medium tracking-wide">
          {siteNotice}
        </div>
      )}

      {/* Desktop Header (PC >= 1024px) */}
      <header className="hidden lg:block sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-zinc-200">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center gap-5">
          {/* Editorial Flat Brand Mark */}
          <Link href="/" className="flex items-center gap-2.5 shrink-0 group">
            <img
              src={logoSrc}
              alt={brandName}
              className="w-8 h-8 rounded-lg object-cover shrink-0 border border-orange-600/15 bg-orange-600"
            />
            <div className="flex items-baseline gap-2">
              <span className="font-bold text-[15px] tracking-tight text-zinc-950">
                {brandName}
              </span>
              {brandSub && (
                <span className="text-xs text-zinc-400 font-medium border-l border-zinc-200 pl-2">
                  {brandSub}
                </span>
              )}
            </div>
          </Link>

          {/* Clean Recessed Search */}
          <form onSubmit={handleSearch} className="flex-1 max-w-md">
            <div className="relative">
              <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder={dict.nav.searchPlaceholder}
                className="w-full pl-9 pr-3.5 py-2 rounded-lg bg-zinc-100/90 border border-transparent focus:bg-white focus:border-zinc-900 outline-none text-sm text-zinc-900 placeholder:text-zinc-400 transition-colors"
              />
            </div>
          </form>

          {/* Navigation Links */}
          <nav className="flex items-center gap-1 text-sm font-medium text-zinc-600 ml-auto shrink-0">
            {user && (
              <>
                <Link
                  href="/messages"
                  className={`relative inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg transition-colors ${
                    pathname.startsWith("/messages")
                      ? "text-zinc-950 bg-zinc-100 font-semibold"
                      : "hover:text-zinc-950"
                  }`}
                >
                  <span>{dict.nav.messages}</span>
                  {unreadChatCount > 0 && (
                    <span className="min-w-4 h-4 px-1 rounded-full bg-orange-600 text-white font-mono-num text-[10px] font-semibold flex items-center justify-center">
                      {unreadChatCount > 99 ? "99+" : unreadChatCount}
                    </span>
                  )}
                </Link>
                {!isAdmin && (
                  <>
                    <Link
                      href="/orders"
                      className={`px-2.5 py-1.5 rounded-lg transition-colors ${
                        pathname.startsWith("/orders")
                          ? "text-zinc-950 bg-zinc-100 font-semibold"
                          : "hover:text-zinc-950"
                      }`}
                    >
                      {dict.nav.orders}
                    </Link>
                    <Link
                      href="/seller/products"
                      className={`px-2.5 py-1.5 rounded-lg transition-colors ${
                        pathname.startsWith("/seller")
                          ? "text-zinc-950 bg-zinc-100 font-semibold"
                          : "hover:text-zinc-950"
                      }`}
                    >
                      {dict.nav.sellerCenter}
                    </Link>
                  </>
                )}
                {isAdmin && (
                  <Link
                    href="/admin"
                    className={`px-3 py-1.5 rounded-lg transition-colors ${
                      pathname.startsWith("/admin")
                        ? "bg-orange-600 text-white font-semibold"
                        : "bg-orange-50 text-orange-700 hover:bg-orange-100 font-semibold"
                    }`}
                  >
                    {dict.nav.admin}
                  </Link>
                )}
              </>
            )}
          </nav>

          {/* Right Utility & Language Cluster */}
          <div className="flex items-center gap-2 shrink-0 pl-3 border-l border-zinc-200">
            {/* Compact Locale Switcher */}
            <button
              type="button"
              onClick={toggleLocale}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-zinc-200 hover:border-orange-500 bg-white text-zinc-700 hover:text-zinc-950 font-mono-num text-xs font-medium transition-colors cursor-pointer"
              title={locale === "zh" ? "Switch to English" : "切换为简体中文"}
              aria-label="Switch language"
            >
              <Globe className="w-3.5 h-3.5 text-zinc-400" />
              <span>{locale === "zh" ? "EN" : "中文"}</span>
            </button>

            {!isAdmin && (
              <>
                <Link
                  href="/sell"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-orange-600 hover:bg-orange-700 active:scale-[0.985] text-white text-xs font-semibold transition-all"
                >
                  <Plus className="w-3.5 h-3.5 stroke-[2.25]" />
                  {dict.nav.publishFull}
                </Link>

                <Link
                  href="/cart"
                  className="relative p-2 rounded-lg hover:bg-zinc-100 text-zinc-700 transition-colors"
                  title={dict.nav.cart}
                  aria-label={dict.nav.cart}
                >
                  <ShoppingBag className="w-[18px] h-[18px]" />
                  {cartCount > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 min-w-4 h-4 px-1 rounded-full bg-orange-600 text-white font-mono-num text-[10px] font-semibold flex items-center justify-center">
                      {cartCount > 99 ? "99+" : cartCount}
                    </span>
                  )}
                </Link>
              </>
            )}

            {user ? (
              <>
                {!isAdmin && (
                  <Link
                    href="/wallet"
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-zinc-200 hover:border-orange-400 bg-white text-zinc-900 font-mono-num text-xs font-semibold transition-colors"
                    title={dict.nav.walletTitle}
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-orange-600" />
                    {user.balanceUsdt}
                    <span className="text-zinc-400 font-normal">U</span>
                  </Link>
                )}

                <Link
                  href="/profile"
                  className="flex items-center gap-2 pl-1.5 pr-2 py-1 rounded-lg hover:bg-zinc-100 transition-colors"
                  title={dict.nav.profile}
                >
                  <span className="w-7 h-7 rounded-md bg-zinc-900 text-white text-xs font-semibold flex items-center justify-center">
                    {user.username.slice(0, 1).toUpperCase()}
                  </span>
                  <span className="text-xs font-medium text-zinc-800 max-w-20 truncate">
                    {user.username}
                  </span>
                </Link>

                <button
                  type="button"
                  onClick={logout}
                  className="p-2 rounded-lg text-zinc-400 hover:text-zinc-900 hover:bg-zinc-100 transition-colors cursor-pointer"
                  title={dict.nav.logout}
                  aria-label={dict.nav.logout}
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </>
            ) : (
              <div className="flex items-center gap-1.5">
                <Link
                  href="/auth/login"
                  className="px-3 py-2 rounded-lg text-xs font-semibold text-zinc-700 hover:bg-zinc-100 transition-colors"
                >
                  {dict.nav.login}
                </Link>
                <Link
                  href="/auth/register"
                  className="px-3 py-2 rounded-lg text-xs font-semibold border border-zinc-300 hover:border-zinc-900 text-zinc-900 transition-colors"
                >
                  {dict.nav.register}
                </Link>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Mobile Top Bar (< 1024px) */}
      <header className="lg:hidden sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-zinc-200">
        <div className="px-3 h-14 flex items-center gap-2">
          <Link href="/" className="flex items-center gap-1.5 shrink-0">
            <img
              src={logoSrc}
              alt={brandName}
              className="w-7 h-7 rounded-md object-cover shrink-0 border border-orange-600/15 bg-orange-600"
            />
            <span className="font-bold text-sm tracking-tight text-zinc-950 max-w-24 truncate">
              {brandName}
            </span>
          </Link>

          <form onSubmit={handleSearch} className="flex-1 min-w-0">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder={dict.nav.searchMobilePlaceholder}
                className="w-full pl-8 pr-2.5 py-1.5 rounded-lg bg-zinc-100 text-xs text-zinc-900 placeholder:text-zinc-400 outline-none focus:bg-white focus:ring-1 focus:ring-zinc-900"
              />
            </div>
          </form>

          <button
            type="button"
            onClick={toggleLocale}
            className="shrink-0 px-2 py-1.5 rounded-lg border border-zinc-200 bg-white text-zinc-700 font-mono-num text-[11px] font-semibold cursor-pointer"
            aria-label="Switch language"
          >
            {locale === "zh" ? "EN" : "中"}
          </button>

          {user ? (
            <div className="flex items-center gap-1.5 shrink-0">
              <Link
                href="/messages"
                className={`relative p-1.5 rounded-lg border bg-white transition-colors ${
                  pathname.startsWith("/messages")
                    ? "border-orange-500 text-orange-600"
                    : "border-zinc-200 text-zinc-700"
                }`}
                aria-label={dict.nav.messages}
              >
                <MessageSquare className="w-4 h-4" />
                {unreadChatCount > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 min-w-4 h-4 px-1 rounded-full bg-orange-600 text-white font-mono-num text-[9px] font-semibold flex items-center justify-center">
                    {unreadChatCount > 99 ? "99+" : unreadChatCount}
                  </span>
                )}
              </Link>
              {isAdmin ? (
                <Link
                  href="/admin"
                  className="shrink-0 px-2.5 py-1.5 rounded-lg bg-orange-600 text-white text-[11px] font-semibold"
                >
                  {dict.nav.admin}
                </Link>
              ) : (
                <Link
                  href="/wallet"
                  className="shrink-0 px-2 py-1.5 rounded-lg border border-zinc-200 bg-white text-zinc-900 font-mono-num text-[11px] font-semibold"
                >
                  {user.balanceUsdt} U
                </Link>
              )}
            </div>
          ) : (
            <Link
              href="/auth/login"
              className="shrink-0 px-2.5 py-1.5 rounded-lg bg-orange-600 text-white text-xs font-semibold"
            >
              {dict.nav.login}
            </Link>
          )}
        </div>
      </header>

      {/* Main Content */}
      <main
        className={`flex-1 ${
          pathname.startsWith("/messages")
            ? "pb-0"
            : hideMobileBottomNav
              ? "pb-24 lg:pb-14"
              : "pb-24 lg:pb-16"
        }`}
      >
        {children}
      </main>

      {/* Desktop Minimal Footer */}
      {!pathname.startsWith("/messages") && (
        <footer className="hidden lg:block border-t border-zinc-200 bg-white mt-auto">
          <div className="max-w-7xl mx-auto px-6 py-5 flex items-center justify-between text-xs text-zinc-500">
            <div className="flex items-center gap-2.5">
              <img
                src={logoSrc}
                alt={brandName}
                className="w-5 h-5 rounded object-cover shrink-0 bg-orange-600"
              />
              <span className="font-semibold text-zinc-900">
                {brandName}
                {brandSub ? ` · ${brandSub}` : ""}
              </span>
              <span>{brandTagline}</span>
            </div>
            <div className="flex items-center gap-5 font-mono-num text-[11px] text-zinc-400">
              <span>TRC-20 · BSC · POLYGON · ERC-20</span>
              <span>{site.siteFooterText || dict.brand.escrowTag}</span>
            </div>
          </div>
        </footer>
      )}

      {/* Mobile Native-Grade Bottom Tab Bar */}
      {!hideMobileBottomNav && (
        <nav className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-zinc-200 pb-safe">
          {isAdmin ? (
            <div className="grid grid-cols-4 h-15 items-center px-1">
              <Link
                href="/"
                className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
                  pathname === "/" ? "text-orange-600 font-semibold" : "text-zinc-400"
                }`}
              >
                <Home className="w-[19px] h-[19px]" />
                <span>{dict.nav.home}</span>
              </Link>

              <Link
                href="/admin"
                className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
                  pathname.startsWith("/admin")
                    ? "text-orange-600 font-semibold"
                    : "text-zinc-400"
                }`}
              >
                <ShieldCheck className="w-[19px] h-[19px]" />
                <span>{dict.nav.admin}</span>
              </Link>

              <Link
                href="/messages"
                className={`min-h-[44px] relative flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
                  pathname.startsWith("/messages")
                    ? "text-orange-600 font-semibold"
                    : "text-zinc-400"
                }`}
              >
                <div className="relative">
                  <MessageSquare className="w-[19px] h-[19px]" />
                  {unreadChatCount > 0 && (
                    <span className="absolute -top-1.5 -right-2.5 min-w-4 h-4 px-1 rounded-full bg-orange-600 text-white font-mono-num text-[9px] font-semibold flex items-center justify-center">
                      {unreadChatCount > 99 ? "99+" : unreadChatCount}
                    </span>
                  )}
                </div>
                <span>{dict.nav.messages}</span>
              </Link>

              <Link
                href="/profile"
                className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
                  pathname.startsWith("/profile")
                    ? "text-orange-600 font-semibold"
                    : "text-zinc-400"
                }`}
              >
                <User className="w-[19px] h-[19px]" />
                <span>{dict.nav.me}</span>
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-5 h-15 items-center px-1">
              <Link
                href="/"
                className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
                  pathname === "/" ? "text-orange-600 font-semibold" : "text-zinc-400"
                }`}
              >
                <Home className="w-[19px] h-[19px]" />
                <span>{dict.nav.home}</span>
              </Link>

              <Link
                href="/cart"
                className={`min-h-[44px] relative flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
                  pathname.startsWith("/cart")
                    ? "text-orange-600 font-semibold"
                    : "text-zinc-400"
                }`}
              >
                <div className="relative">
                  <ShoppingBag className="w-[19px] h-[19px]" />
                  {cartCount > 0 && (
                    <span className="absolute -top-1.5 -right-2.5 min-w-4 h-4 px-1 rounded-full bg-orange-600 text-white font-mono-num text-[9px] font-semibold flex items-center justify-center">
                      {cartCount > 99 ? "99+" : cartCount}
                    </span>
                  )}
                </div>
                <span>{dict.nav.cart}</span>
              </Link>

              <Link
                href="/sell"
                className="min-h-[44px] flex flex-col items-center justify-center"
                aria-label={dict.nav.publishFull}
              >
                <span className="w-10 h-8 rounded-lg bg-orange-600 text-white flex items-center justify-center active:scale-95 transition-transform">
                  <Plus className="w-4 h-4 stroke-[2.5]" />
                </span>
                <span className="text-[10px] font-semibold text-orange-700 mt-0.5">
                  {dict.nav.publish}
                </span>
              </Link>

              <Link
                href="/orders"
                className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
                  pathname.startsWith("/orders")
                    ? "text-orange-600 font-semibold"
                    : "text-zinc-400"
                }`}
              >
                <ClipboardList className="w-[19px] h-[19px]" />
                <span>{dict.nav.orders}</span>
              </Link>

              <Link
                href={user ? "/profile" : "/auth/login"}
                className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
                  pathname.startsWith("/profile") ||
                  pathname.startsWith("/wallet") ||
                  pathname.startsWith("/seller")
                    ? "text-orange-600 font-semibold"
                    : "text-zinc-400"
                }`}
              >
                <User className="w-[19px] h-[19px]" />
                <span>{user ? dict.nav.me : dict.nav.login}</span>
              </Link>
            </div>
          )}
        </nav>
      )}
    </div>
  );
}
