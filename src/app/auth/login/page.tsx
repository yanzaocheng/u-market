"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/components/providers/AuthProvider";
import { useI18n } from "@/components/providers/I18nProvider";
import { useSiteConfig } from "@/components/providers/SiteConfigProvider";

function LoginFormInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextUrl = searchParams.get("next") || "/";
  const { demoMode, refreshAuth, toast } = useAuth();
  const { dict, locale } = useI18n();
  const { site } = useSiteConfig();

  const [account, setAccount] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ account, password }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast(json.error || dict.auth.loginFailed, "error");
        return;
      }
      await refreshAuth();
      toast(`${dict.auth.welcomeBack}${json.user.username}`, "success");
      const target =
        json.user.role === "ADMIN" && nextUrl === "/" ? "/admin" : nextUrl;
      router.push(target);
    } finally {
      setSubmitting(false);
    }
  };

  const quickFill = (email: string, pwd: string) => {
    setAccount(email);
    setPassword(pwd);
  };

  return (
    <div className="max-w-md mx-auto px-4 py-10 sm:py-16">
      <div className="bg-white rounded-xl border border-zinc-200 p-6 sm:p-8">
        <div className="mb-6">
          <img
            src={site.siteLogoUrl || "/logo-freefish.png"}
            alt={locale === "en" ? site.siteNameEn : site.siteNameZh}
            className="w-10 h-10 rounded-lg object-cover mb-4 border border-orange-600/15 bg-orange-600"
          />
          <h1 className="text-xl font-bold tracking-tight text-zinc-950">
            {dict.auth.loginTitle}
          </h1>
          <p className="text-xs text-zinc-500 mt-1">{dict.auth.loginSub}</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-zinc-700 mb-1.5">
              {dict.auth.accountLabel}
            </label>
            <input
              type="text"
              required
              value={account}
              onChange={(e) => setAccount(e.target.value)}
              placeholder={dict.auth.accountPlaceholder}
              className="w-full px-3.5 py-2.5 rounded-lg border border-zinc-300 text-sm outline-none focus:border-zinc-900"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-700 mb-1.5">
              {dict.auth.passwordLabel}
            </label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={dict.auth.passwordPlaceholder}
              className="w-full px-3.5 py-2.5 rounded-lg border border-zinc-300 text-sm outline-none focus:border-zinc-900"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 rounded-lg bg-orange-600 hover:bg-orange-700 disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer"
          >
            {submitting ? dict.auth.loggingIn : dict.auth.loginBtn}
          </button>
        </form>

        {demoMode && (
          <div className="mt-6 pt-5 border-t border-zinc-200">
            <div className="text-xs font-medium text-zinc-500 mb-2.5">
              {dict.auth.demoQuickFill}
            </div>
            <div className="space-y-1.5">
              <button
                type="button"
                onClick={() => quickFill("bob@umall.demo", "Demo123!")}
                className="w-full flex items-center justify-between px-3 py-2 rounded-lg border border-zinc-200 hover:border-zinc-900 text-xs transition-colors cursor-pointer"
              >
                <span className="font-medium text-zinc-900">{dict.auth.demoBob}</span>
                <span className="font-mono-num text-zinc-400">bob@umall.demo</span>
              </button>
              <button
                type="button"
                onClick={() => quickFill("alice@umall.demo", "Demo123!")}
                className="w-full flex items-center justify-between px-3 py-2 rounded-lg border border-zinc-200 hover:border-zinc-900 text-xs transition-colors cursor-pointer"
              >
                <span className="font-medium text-zinc-900">{dict.auth.demoAlice}</span>
                <span className="font-mono-num text-zinc-400">alice@umall.demo</span>
              </button>
              <button
                type="button"
                onClick={() => quickFill("admin@umall.demo", "Admin123!")}
                className="w-full flex items-center justify-between px-3 py-2 rounded-lg border border-zinc-200 hover:border-orange-600 text-xs transition-colors cursor-pointer"
              >
                <span className="font-medium text-orange-700">{dict.auth.demoAdmin}</span>
                <span className="font-mono-num text-zinc-400">admin@umall.demo</span>
              </button>
            </div>
          </div>
        )}

        <p className="mt-5 text-center text-xs text-zinc-500">
          {dict.auth.noAccount}{" "}
          <Link href="/auth/register" className="text-zinc-950 font-semibold underline">
            {dict.auth.registerLink}
          </Link>
        </p>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-sm text-zinc-400">Loading...</div>}>
      <LoginFormInner />
    </Suspense>
  );
}
