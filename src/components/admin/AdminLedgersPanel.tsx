"use client";

import React, { useEffect, useState, useCallback } from "react";
import { Search } from "lucide-react";
import { useI18n } from "@/components/providers/I18nProvider";

interface LedgerRow {
  id: string;
  type: string;
  user: { id: string; username: string; email: string };
  amountUsdt: string;
  frozenDeltaUsdt: string;
  balanceAfterUsdt: string;
  frozenAfterUsdt: string;
  note: string;
  createdAt: string;
}

const LEDGER_TYPES = [
  "ESCROW_RELEASE",
  "REFUND_CREDIT",
  "WITHDRAW_FREEZE",
  "WITHDRAW_COMPLETE",
  "WITHDRAW_REJECT_UNFREEZE",
  "ADMIN_ADJUST",
];

export function AdminLedgersPanel() {
  const { dict, formatDateTime } = useI18n();
  const t = dict.admin;

  const [ledgers, setLedgers] = useState<LedgerRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [type, setType] = useState("ALL");

  const loadLedgers = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (q.trim()) params.set("q", q.trim());
      if (type !== "ALL") params.set("type", type);
      const res = await fetch(`/api/admin/ledgers?${params.toString()}`, {
        cache: "no-store",
      });
      if (res.ok) {
        const json = await res.json();
        setLedgers(json.ledgers ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, [q, type]);

  useEffect(() => {
    loadLedgers();
  }, [loadLedgers]);

  return (
    <div className="bg-white rounded-xl border border-zinc-200 overflow-hidden">
      <div className="p-4 border-b border-zinc-200 flex flex-col sm:flex-row gap-2.5">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={t.ledgersSearchPlaceholder}
            className="w-full pl-9 pr-3 py-2 rounded-lg border border-zinc-200 bg-zinc-50 focus:bg-white focus:border-zinc-900 text-xs outline-none"
          />
        </div>
        <select
          value={type}
          onChange={(e) => setType(e.target.value)}
          className="px-3 py-2 rounded-lg border border-zinc-200 bg-white font-mono-num text-xs font-medium text-zinc-700 outline-none cursor-pointer"
        >
          <option value="ALL">{t.ledgersTypeAll}</option>
          {LEDGER_TYPES.map((lt) => (
            <option key={lt} value={lt}>
              {lt}
            </option>
          ))}
        </select>
      </div>

      <div className="divide-y divide-zinc-100">
        {loading ? (
          <div className="py-12 text-center text-xs text-zinc-400">
            {dict.common.loading}
          </div>
        ) : ledgers.length === 0 ? (
          <div className="py-12 text-center text-xs text-zinc-400">
            {t.ledgersEmpty}
          </div>
        ) : (
          ledgers.map((l) => {
            const isPositive =
              !l.amountUsdt.startsWith("-") && l.amountUsdt !== "0.00";
            return (
              <div
                key={l.id}
                className="px-4 py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-2 py-0.5 rounded bg-zinc-100 border border-zinc-200 font-mono-num text-[10px] font-semibold text-zinc-700">
                      {l.type}
                    </span>
                    <span className="font-semibold text-zinc-950">
                      {l.user.username}
                    </span>
                    <span className="font-mono-num text-zinc-400 text-[11px]">
                      {l.user.email}
                    </span>
                  </div>
                  <div className="text-zinc-700">{l.note}</div>
                  <div className="font-mono-num text-[11px] text-zinc-400">
                    {formatDateTime(l.createdAt)} · {dict.wallet.balanceAfterPrefix}{" "}
                    {l.balanceAfterUsdt} U (Frozen {l.frozenAfterUsdt} U)
                  </div>
                </div>

                <div
                  className={`font-mono-num font-bold text-sm shrink-0 ${
                    isPositive
                      ? "text-emerald-700"
                      : l.amountUsdt.startsWith("-")
                        ? "text-rose-600"
                        : "text-zinc-500"
                  }`}
                >
                  {isPositive ? `+${l.amountUsdt}` : l.amountUsdt} USDT
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
