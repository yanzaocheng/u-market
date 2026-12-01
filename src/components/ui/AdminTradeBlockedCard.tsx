"use client";

import React from "react";
import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { useI18n } from "@/components/providers/I18nProvider";

export function AdminTradeBlockedCard() {
  const { dict } = useI18n();

  return (
    <div className="max-w-md mx-auto px-4 py-16 text-center">
      <div className="bg-white rounded-xl border border-zinc-200 p-8 space-y-3">
        <div className="w-11 h-11 rounded-xl bg-orange-50 border border-orange-200 text-orange-600 flex items-center justify-center mx-auto">
          <ShieldCheck className="w-5 h-5" />
        </div>
        <h1 className="text-base font-bold text-zinc-950">
          {dict.common.adminTradeBlockedTitle}
        </h1>
        <p className="text-xs text-zinc-500 leading-relaxed">
          {dict.common.adminTradeBlockedDesc}
        </p>
        <div className="pt-2">
          <Link
            href="/admin"
            className="inline-block px-5 py-2.5 rounded-lg bg-orange-600 hover:bg-orange-700 text-white text-xs font-semibold transition-colors"
          >
            {dict.common.adminGoConsole}
          </Link>
        </div>
      </div>
    </div>
  );
}
