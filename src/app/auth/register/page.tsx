"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/components/providers/AuthProvider";
import { useI18n } from "@/components/providers/I18nProvider";
import { useSiteConfig } from "@/components/providers/SiteConfigProvider";

export default function RegisterPage() {
  const router = useRouter();
  const { refreshAuth, toast } = useAuth();
  const { dict, locale } = useI18n();
  const { site } = useSiteConfig();

  const [email, setEmail] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, username, password }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast(json.error || dict.auth.registerFailed, "error");
        return;
      }
      await refreshAuth();
      toast(dict.auth.registerSuccess, "success");
      router.push("/");
    } finally {
      setSubmitting(false);
    }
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
            {dict.auth.registerTitle}
          </h1>
          <p className="text-xs text-zinc-500 mt-1">{dict.auth.registerSub}</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-zinc-700 mb-1.5">
              {dict.auth.usernameLabel}
            </label>
            <input
              type="text"
              required
              minLength={2}
              maxLength={24}
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder={dict.auth.usernamePlaceholder}
              className="w-full px-3.5 py-2.5 rounded-lg border border-zinc-300 text-sm outline-none focus:border-zinc-900"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-700 mb-1.5">
              {dict.auth.emailLabel}
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={dict.auth.emailPlaceholder}
              className="w-full px-3.5 py-2.5 rounded-lg border border-zinc-300 text-sm outline-none focus:border-zinc-900"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-700 mb-1.5">
              {dict.auth.setPasswordLabel}
            </label>
            <input
              type="password"
              required
              minLength={6}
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
            {submitting ? dict.auth.registering : dict.auth.registerBtn}
          </button>
        </form>

        <p className="mt-5 text-center text-xs text-zinc-500">
          {dict.auth.hasAccount}{" "}
          <Link href="/auth/login" className="text-zinc-950 font-semibold underline">
            {dict.auth.loginLink}
          </Link>
        </p>
      </div>
    </div>
  );
}
