"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { useAuth } from "@/components/providers/AuthProvider";
import { useI18n } from "@/components/providers/I18nProvider";
import { AdminTradeBlockedCard } from "@/components/ui/AdminTradeBlockedCard";
import { ChainBadge } from "@/components/ui/Badges";

interface WalletData {
  wallet: {
    balanceUsdt: string;
    frozenUsdt: string;
    totalEarnedUsdt: string;
    completedSalesCount: number;
    defaultWalletAddress: string | null;
  };
  chains: Array<{
    key: "TRC20" | "BSC" | "POLYGON" | "ETH";
    name: string;
    shortName: string;
    networkLabel: string;
    family: "TRON" | "EVM";
    withdrawFeeUsdt: string;
    minWithdrawUsdt: string;
    estimatedArrival: string;
  }>;
  ledgers: Array<{
    id: string;
    type: string;
    amountUsdt: string;
    balanceAfterUsdt: string;
    note: string;
    createdAt: string;
  }>;
  withdrawals: Array<{
    id: string;
    chain: string;
    toAddress: string;
    amountUsdt: string;
    networkFeeUsdt: string;
    netAmountUsdt: string;
    status: string;
    payoutTxHash: string | null;
    adminNote: string | null;
    createdAt: string;
  }>;
}

export default function WalletPage() {
  const { user, loading: authLoading, refreshAuth, toast } = useAuth();
  const { dict, formatDateTime } = useI18n();
  const t = dict.wallet;

  const [data, setData] = useState<WalletData | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<"withdrawals" | "ledgers">("withdrawals");

  const [chain, setChain] = useState<"TRC20" | "BSC" | "POLYGON" | "ETH">("TRC20");
  const [toAddress, setToAddress] = useState("");
  const [amountUsdt, setAmountUsdt] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const loadWallet = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/wallet", { cache: "no-store" });
      if (res.ok) {
        const json: WalletData = await res.json();
        setData(json);
        if (json.wallet.defaultWalletAddress && !toAddress) {
          setToAddress(json.wallet.defaultWalletAddress);
        }
      }
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (user) loadWallet();
    else if (!authLoading) setLoading(false);
  }, [user, authLoading, loadWallet]);

  const activeChain = data?.chains.find((c) => c.key === chain);
  const numAmount = Number(amountUsdt);
  const feeNum = Number(activeChain?.withdrawFeeUsdt || 0);
  const netArrival =
    Number.isFinite(numAmount) && numAmount > feeNum
      ? (numAmount - feeNum).toFixed(2)
      : "0.00";

  const handleWithdraw = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/wallet/withdraw", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chain, toAddress, amountUsdt }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast(json.error || t.withdrawFailed, "error");
        return;
      }
      toast(t.withdrawSuccess, "success");
      setAmountUsdt("");
      await Promise.all([loadWallet(), refreshAuth()]);
    } finally {
      setSubmitting(false);
    }
  };

  if (!authLoading && !user) {
    return (
      <div className="max-w-md mx-auto px-4 py-16 text-center">
        <p className="font-semibold text-zinc-900">{t.needLogin}</p>
        <Link
          href="/auth/login?next=/wallet"
          className="inline-block mt-4 px-5 py-2.5 rounded-lg bg-zinc-900 text-white text-xs font-semibold"
        >
          {dict.common.loginNow}
        </Link>
      </div>
    );
  }

  if (!authLoading && user?.role === "ADMIN") {
    return <AdminTradeBlockedCard />;
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 pt-5 sm:pt-8 pb-12 space-y-6">
      <div className="pb-4 border-b border-zinc-200">
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-zinc-950">
          {t.pageTitle}
        </h1>
        <p className="text-xs sm:text-sm text-zinc-500 mt-1">{t.pageSub}</p>
      </div>

      {loading || !data ? (
        <div className="py-12 text-center text-sm text-zinc-400">{t.loading}</div>
      ) : (
        <>
          <div className="bg-white rounded-xl border border-zinc-200 grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-zinc-200">
            <div className="p-5">
              <div className="flex items-center gap-1.5 text-xs text-zinc-500">
                <span className="w-1.5 h-1.5 rounded-full bg-orange-600" />
                {t.availableLabel}
              </div>
              <div className="mt-2 font-mono-num text-3xl font-bold text-zinc-950 tracking-tight">
                {data.wallet.balanceUsdt}
                <span className="text-xs font-medium text-zinc-400 ml-1.5">USDT</span>
              </div>
            </div>

            <div className="p-5">
              <div className="flex items-center gap-1.5 text-xs text-zinc-500">
                <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                {t.frozenLabel}
              </div>
              <div className="mt-2 font-mono-num text-2xl font-semibold text-zinc-900">
                {data.wallet.frozenUsdt}
                <span className="text-xs font-medium text-zinc-400 ml-1.5">USDT</span>
              </div>
            </div>

            <div className="p-5">
              <div className="text-xs text-zinc-500">{t.earnedLabel}</div>
              <div className="mt-2 font-mono-num text-2xl font-semibold text-zinc-900">
                {data.wallet.totalEarnedUsdt}
                <span className="text-xs font-medium text-zinc-400 ml-1.5">USDT</span>
              </div>
              <div className="font-mono-num text-[11px] text-zinc-400 mt-1">
                {t.completedSalesPrefix} {data.wallet.completedSalesCount}{" "}
                {t.completedSalesSuffix}
              </div>
            </div>
          </div>

          <section className="bg-white rounded-xl border border-zinc-200 p-5 sm:p-6">
            <h2 className="text-sm font-bold text-zinc-950 mb-4">{t.withdrawTitle}</h2>

            <form onSubmit={handleWithdraw} className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {data.chains.map((c) => (
                  <button
                    key={c.key}
                    type="button"
                    onClick={() => setChain(c.key)}
                    className={`p-3 rounded-lg border text-left transition-colors cursor-pointer ${
                      chain === c.key
                        ? "border-zinc-950 bg-zinc-50 ring-1 ring-zinc-950"
                        : "border-zinc-200 hover:border-zinc-400 bg-white"
                    }`}
                  >
                    <div className="font-mono-num font-semibold text-xs text-zinc-950">
                      {c.shortName}
                    </div>
                    <div className="font-mono-num text-[11px] text-zinc-500 mt-0.5">
                      {t.feePrefix} {c.withdrawFeeUsdt} U · {t.minPrefix}{" "}
                      {c.minWithdrawUsdt} U
                    </div>
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1.5">
                    {t.toAddressLabel} ({activeChain?.shortName})
                  </label>
                  <input
                    type="text"
                    required
                    value={toAddress}
                    onChange={(e) => setToAddress(e.target.value)}
                    placeholder={
                      chain === "TRC20" ? t.tronPlaceholder : t.evmPlaceholder
                    }
                    className="w-full px-3.5 py-2.5 rounded-lg border border-zinc-300 font-mono-num text-xs sm:text-sm outline-none focus:border-zinc-900"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-medium text-zinc-700">
                      {t.amountLabel}
                    </label>
                    <button
                      type="button"
                      onClick={() => setAmountUsdt(data.wallet.balanceUsdt)}
                      className="text-[11px] font-semibold text-orange-700 hover:underline cursor-pointer"
                    >
                      {t.withdrawAll}
                    </button>
                  </div>
                  <input
                    type="number"
                    step="0.01"
                    min={activeChain?.minWithdrawUsdt || "5"}
                    required
                    value={amountUsdt}
                    onChange={(e) => setAmountUsdt(e.target.value)}
                    placeholder={`${t.minAmountPlaceholder} ${activeChain?.minWithdrawUsdt || 5} USDT`}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-zinc-300 font-mono-num text-sm font-semibold outline-none focus:border-zinc-900"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-zinc-100">
                <div className="text-xs text-zinc-500 font-mono-num flex flex-wrap gap-4">
                  <span>
                    {t.networkFeeLabel} {activeChain?.withdrawFeeUsdt} USDT
                  </span>
                  <span className="text-zinc-950 font-semibold">
                    {t.netArrivalLabel} {netArrival} USDT
                  </span>
                </div>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 disabled:opacity-60 text-white text-xs sm:text-sm font-semibold cursor-pointer"
                >
                  {submitting ? dict.common.submitting : t.submitWithdraw}
                </button>
              </div>
            </form>
          </section>

          <section className="bg-white rounded-xl border border-zinc-200 overflow-hidden">
            <div className="flex border-b border-zinc-200 px-5 gap-6 text-xs sm:text-sm">
              <button
                type="button"
                onClick={() => setTab("withdrawals")}
                className={`py-3.5 border-b-2 transition-colors cursor-pointer ${
                  tab === "withdrawals"
                    ? "border-orange-600 text-zinc-950 font-semibold"
                    : "border-transparent text-zinc-500 hover:text-zinc-900"
                }`}
              >
                {t.tabWithdrawals}
                <span className="ml-1.5 font-mono-num text-xs text-zinc-400">
                  {data.withdrawals.length}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setTab("ledgers")}
                className={`py-3.5 border-b-2 transition-colors cursor-pointer ${
                  tab === "ledgers"
                    ? "border-orange-600 text-zinc-950 font-semibold"
                    : "border-transparent text-zinc-500 hover:text-zinc-900"
                }`}
              >
                {t.tabLedgers}
                <span className="ml-1.5 font-mono-num text-xs text-zinc-400">
                  {data.ledgers.length}
                </span>
              </button>
            </div>

            <div className="px-5">
              {tab === "withdrawals" ? (
                data.withdrawals.length === 0 ? (
                  <p className="text-center text-xs text-zinc-400 py-10">
                    {t.emptyWithdrawals}
                  </p>
                ) : (
                  <div className="divide-y divide-zinc-100">
                    {data.withdrawals.map((w) => (
                      <div
                        key={w.id}
                        className="py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs"
                      >
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <ChainBadge chain={w.chain} />
                            <span className="font-mono-num font-semibold text-zinc-950">
                              {w.amountUsdt} USDT
                            </span>
                            <span className="font-mono-num text-zinc-500">
                              ({t.actualNetPrefix} {w.netAmountUsdt} USDT)
                            </span>
                            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded border border-zinc-200 bg-white text-[11px] font-medium text-zinc-700">
                              <span
                                className={`w-1.5 h-1.5 rounded-full ${
                                  w.status === "PAID"
                                    ? "bg-emerald-600"
                                    : w.status === "REJECTED"
                                      ? "bg-rose-600"
                                      : "bg-amber-500"
                                }`}
                              />
                              {w.status === "PAID"
                                ? t.statusPaid
                                : w.status === "REJECTED"
                                  ? t.statusRejected
                                  : t.statusPending}
                            </span>
                          </div>
                          <div className="font-mono-num text-zinc-500 break-all">
                            {w.toAddress}
                          </div>
                          {w.payoutTxHash && (
                            <div className="font-mono-num text-orange-700 break-all">
                              TxHash: {w.payoutTxHash}
                            </div>
                          )}
                          {w.adminNote && (
                            <div className="text-zinc-500">
                              {t.notePrefix}
                              {w.adminNote}
                            </div>
                          )}
                        </div>
                        <div className="font-mono-num text-zinc-400 shrink-0">
                          {formatDateTime(w.createdAt)}
                        </div>
                      </div>
                    ))}
                  </div>
                )
              ) : data.ledgers.length === 0 ? (
                <p className="text-center text-xs text-zinc-400 py-10">
                  {t.emptyLedgers}
                </p>
              ) : (
                <div className="divide-y divide-zinc-100">
                  {data.ledgers.map((l) => {
                    const isPositive =
                      !l.amountUsdt.startsWith("-") && l.amountUsdt !== "0.00";
                    return (
                      <div
                        key={l.id}
                        className="py-3.5 flex items-center justify-between gap-3 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="font-medium text-zinc-900">{l.note}</div>
                          <div className="font-mono-num text-[11px] text-zinc-400 mt-0.5">
                            {formatDateTime(l.createdAt)} · {t.balanceAfterPrefix}{" "}
                            {l.balanceAfterUsdt} USDT
                          </div>
                        </div>
                        <div
                          className={`font-mono-num font-semibold text-sm shrink-0 ${
                            isPositive
                              ? "text-orange-700"
                              : l.amountUsdt.startsWith("-")
                                ? "text-zinc-950"
                                : "text-zinc-400"
                          }`}
                        >
                          {isPositive ? `+${l.amountUsdt}` : l.amountUsdt} U
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
