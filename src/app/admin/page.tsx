"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import {
  LayoutDashboard,
  Users,
  Package,
  Tags,
  ClipboardList,
  ArrowUpRight,
  Scale,
  BookOpen,
  Globe,
  Settings,
  RefreshCw,
  Wallet,
} from "lucide-react";
import { useAuth } from "@/components/providers/AuthProvider";
import { useI18n } from "@/components/providers/I18nProvider";
import { ChainBadge, OrderStatusBadge } from "@/components/ui/Badges";
import { AdminUsersPanel } from "@/components/admin/AdminUsersPanel";
import { AdminProductsPanel } from "@/components/admin/AdminProductsPanel";
import { AdminCategoriesPanel } from "@/components/admin/AdminCategoriesPanel";
import { AdminOrdersPanel } from "@/components/admin/AdminOrdersPanel";
import { AdminLedgersPanel } from "@/components/admin/AdminLedgersPanel";
import { AdminSitePanel } from "@/components/admin/AdminSitePanel";
import { AdminSettingsPanel } from "@/components/admin/AdminSettingsPanel";

interface AdminOverview {
  stats: {
    userCount: number;
    bannedUserCount: number;
    activeProductCount: number;
    totalProductCount: number;
    categoryCount: number;
    paidOrdersCount: number;
    totalGmvUsdt: string;
    totalFeesUsdt: string;
    escrowHoldingUsdt: string;
    escrowHoldingCount: number;
    pendingWithdrawalsCount: number;
    openDisputesCount: number;
    platformFeePercent: string;
  };
  withdrawals: Array<{
    id: string;
    user: { id: string; username: string; email: string };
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
  disputes: Array<{
    id: string;
    orderNo: string;
    subtotalUsdt: string;
    payChain: string;
    refundReason: string | null;
    buyer: { username: string; email: string };
    seller: { username: string; email: string };
    items: Array<{ titleSnapshot: string; quantity: number }>;
  }>;
  recentOrders: Array<{
    id: string;
    orderNo: string;
    status: string;
    subtotalUsdt: string;
    payChain: string;
    buyer: { username: string };
    seller: { username: string };
    createdAt: string;
  }>;
}

type AdminSection =
  | "overview"
  | "users"
  | "products"
  | "categories"
  | "orders"
  | "withdrawals"
  | "disputes"
  | "ledgers"
  | "site"
  | "settings";

export default function AdminDashboardPage() {
  const { user, loading: authLoading, toast } = useAuth();
  const { dict } = useI18n();
  const t = dict.admin;

  const [data, setData] = useState<AdminOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [section, setSection] = useState<AdminSection>("overview");
  const [txInputs, setTxInputs] = useState<Record<string, string>>({});
  const [noteInputs, setNoteInputs] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/overview", { cache: "no-store" });
      if (res.ok) {
        setData(await res.json());
      } else {
        setData(null);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user?.role === "ADMIN") loadOverview();
    else if (!authLoading) setLoading(false);
  }, [user, authLoading, loadOverview]);

  const handleReviewWithdrawal = async (
    id: string,
    action: "PAID" | "REJECTED"
  ) => {
    setBusyId(id);
    try {
      const res = await fetch(`/api/admin/withdrawals/${id}/review`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          payoutTxHash:
            txInputs[id] ||
            (action === "PAID" ? `payout_tx_${Date.now()}` : undefined),
          adminNote: noteInputs[id] || "",
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast(json.error || t.actionFailed, "error");
        return;
      }
      toast(action === "PAID" ? t.toastPaid : t.toastRejected, "success");
      loadOverview();
    } finally {
      setBusyId(null);
    }
  };

  const handleResolveDispute = async (orderId: string, approve: boolean) => {
    setBusyId(orderId);
    try {
      const res = await fetch(`/api/admin/disputes/${orderId}/resolve`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          approve,
          adminNote: noteInputs[orderId] || "",
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast(json.error || t.arbitrationFailed, "error");
        return;
      }
      toast(approve ? t.toastApprovedRefund : t.toastRejectedRefund, "success");
      loadOverview();
    } finally {
      setBusyId(null);
    }
  };

  if (!authLoading && (!user || user.role !== "ADMIN")) {
    return (
      <div className="max-w-md mx-auto px-4 py-16 text-center">
        <p className="font-semibold text-zinc-900">{t.forbiddenTitle}</p>
        <p className="text-xs text-zinc-500 mt-1.5">{t.forbiddenSub}</p>
        <Link
          href="/auth/login?next=/admin"
          className="inline-block mt-4 px-5 py-2.5 rounded-lg bg-orange-600 text-white text-xs font-semibold"
        >
          {t.switchAdminBtn}
        </Link>
      </div>
    );
  }

  const navItems: Array<{
    key: AdminSection;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }> = [
    { key: "overview", label: t.navOverview, icon: LayoutDashboard },
    { key: "users", label: t.navUsers, icon: Users },
    { key: "products", label: t.navProducts, icon: Package },
    { key: "categories", label: t.navCategories, icon: Tags },
    { key: "orders", label: t.navOrders, icon: ClipboardList },
    {
      key: "withdrawals",
      label: t.navWithdrawals,
      icon: Wallet,
      badge: data?.stats.pendingWithdrawalsCount,
    },
    {
      key: "disputes",
      label: t.navDisputes,
      icon: Scale,
      badge: data?.stats.openDisputesCount,
    },
    { key: "ledgers", label: t.navLedgers, icon: BookOpen },
    { key: "site", label: t.navSite, icon: Globe },
    { key: "settings", label: t.navSettings, icon: Settings },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-5 sm:pt-7 pb-14">
      {/* Header */}
      <div className="pb-4 border-b border-zinc-200 flex items-end justify-between gap-3 mb-5">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-zinc-950">
            {t.pageTitle}
          </h1>
          <p className="text-xs sm:text-sm text-zinc-500 mt-1">{t.pageSub}</p>
        </div>
        <button
          type="button"
          onClick={loadOverview}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white border border-zinc-200 hover:border-orange-500 text-xs font-medium text-zinc-700 cursor-pointer shrink-0"
        >
          <RefreshCw className="w-3.5 h-3.5" /> {dict.common.refresh}
        </button>
      </div>

      {/* Mobile Section Navigation */}
      <div className="lg:hidden flex gap-1.5 overflow-x-auto no-scrollbar pb-3 mb-4 border-b border-zinc-200">
        {navItems.map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => setSection(item.key)}
            className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
              section === item.key
                ? "bg-orange-600 text-white font-semibold"
                : "bg-white border border-zinc-200 text-zinc-700"
            }`}
          >
            <span>{item.label}</span>
            {item.badge !== undefined && item.badge > 0 && (
              <span
                className={`px-1.5 py-0.2 rounded-full font-mono-num text-[10px] ${
                  section === item.key
                    ? "bg-white/25 text-white"
                    : "bg-orange-100 text-orange-800"
                }`}
              >
                {item.badge}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Desktop Split: Left Sidebar + Right Operations Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <aside className="hidden lg:block lg:col-span-3 xl:col-span-2 bg-white rounded-xl border border-zinc-200 p-2 sticky top-22">
          <nav className="space-y-0.5">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = section === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setSection(item.key)}
                  className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                    active
                      ? "bg-orange-50 text-orange-800 font-semibold"
                      : "text-zinc-600 hover:bg-zinc-50 hover:text-zinc-950"
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon
                      className={`w-4 h-4 ${
                        active ? "text-orange-600" : "text-zinc-400"
                      }`}
                    />
                    {item.label}
                  </span>
                  {item.badge !== undefined && item.badge > 0 && (
                    <span className="px-1.5 py-0.5 rounded-full bg-orange-600 text-white font-mono-num text-[10px] font-semibold">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </aside>

        {/* Main Panel Content */}
        <div className="lg:col-span-9 xl:col-span-10 space-y-5 min-w-0">
          {section === "overview" &&
            (loading || !data ? (
              <div className="bg-white rounded-xl border border-zinc-200 py-14 text-center text-xs text-zinc-400">
                {t.loading}
              </div>
            ) : (
              <>
                {/* Row 1: Financial KPI Rail */}
                <div className="bg-white rounded-xl border border-zinc-200 grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-zinc-200">
                  <div className="p-4 sm:p-5">
                    <div className="text-xs text-zinc-500">{t.kpiGmv}</div>
                    <div className="font-mono-num text-xl sm:text-2xl font-bold text-orange-600 mt-1.5">
                      {data.stats.totalGmvUsdt}
                      <span className="text-xs font-normal text-zinc-400 ml-1">U</span>
                    </div>
                  </div>

                  <div className="p-4 sm:p-5">
                    <div className="text-xs text-zinc-500">{t.kpiEscrow}</div>
                    <div className="font-mono-num text-xl sm:text-2xl font-bold text-zinc-950 mt-1.5">
                      {data.stats.escrowHoldingUsdt}
                      <span className="text-xs font-normal text-zinc-400 ml-1">U</span>
                    </div>
                    <div className="font-mono-num text-[11px] text-zinc-400 mt-0.5">
                      {data.stats.escrowHoldingCount} {t.kpiInProgressSuffix}
                    </div>
                  </div>

                  <div className="p-4 sm:p-5">
                    <div className="text-xs text-zinc-500">{t.kpiFees}</div>
                    <div className="font-mono-num text-xl sm:text-2xl font-bold text-zinc-950 mt-1.5">
                      {data.stats.totalFeesUsdt}
                      <span className="text-xs font-normal text-zinc-400 ml-1">U</span>
                    </div>
                    <div className="font-mono-num text-[11px] text-zinc-400 mt-0.5">
                      {t.kpiFeeRateLabel} {data.stats.platformFeePercent}%
                    </div>
                  </div>

                  <div className="p-4 sm:p-5">
                    <div className="flex items-center gap-1.5 text-xs text-zinc-500">
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          data.stats.pendingWithdrawalsCount +
                            data.stats.openDisputesCount >
                          0
                            ? "bg-orange-600 animate-pulse"
                            : "bg-zinc-300"
                        }`}
                      />
                      {t.kpiPendingWithdrawals} / {t.kpiDisputes}
                    </div>
                    <div className="font-mono-num text-xl sm:text-2xl font-bold text-zinc-950 mt-1.5">
                      {data.stats.pendingWithdrawalsCount} /{" "}
                      {data.stats.openDisputesCount}
                    </div>
                  </div>
                </div>

                {/* Row 2: Marketplace Supply & Users Rail */}
                <div className="bg-white rounded-xl border border-zinc-200 grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-zinc-200">
                  <button
                    type="button"
                    onClick={() => setSection("users")}
                    className="p-4 sm:p-5 text-left hover:bg-zinc-50 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center justify-between text-xs text-zinc-500">
                      <span>{t.kpiUsers}</span>
                      <ArrowUpRight className="w-3.5 h-3.5 text-zinc-400" />
                    </div>
                    <div className="font-mono-num text-2xl font-bold text-zinc-950 mt-1">
                      {data.stats.userCount}
                    </div>
                    <div className="font-mono-num text-[11px] text-zinc-400 mt-0.5">
                      {data.stats.bannedUserCount} {t.kpiBannedSuffix}
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setSection("products")}
                    className="p-4 sm:p-5 text-left hover:bg-zinc-50 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center justify-between text-xs text-zinc-500">
                      <span>{t.kpiProducts}</span>
                      <ArrowUpRight className="w-3.5 h-3.5 text-zinc-400" />
                    </div>
                    <div className="font-mono-num text-2xl font-bold text-zinc-950 mt-1">
                      {data.stats.activeProductCount}
                    </div>
                    <div className="font-mono-num text-[11px] text-zinc-400 mt-0.5">
                      {t.kpiTotalSuffix} {data.stats.totalProductCount}
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setSection("categories")}
                    className="p-4 sm:p-5 text-left hover:bg-zinc-50 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center justify-between text-xs text-zinc-500">
                      <span>{t.navCategories}</span>
                      <ArrowUpRight className="w-3.5 h-3.5 text-zinc-400" />
                    </div>
                    <div className="font-mono-num text-2xl font-bold text-zinc-950 mt-1">
                      {data.stats.categoryCount}
                    </div>
                    <div className="text-[11px] text-orange-700 font-medium mt-0.5">
                      {t.navSettings} →
                    </div>
                  </button>
                </div>

                {/* Recent Orders Preview */}
                <div className="bg-white rounded-xl border border-zinc-200 overflow-hidden">
                  <div className="px-5 py-3.5 border-b border-zinc-200 flex items-center justify-between">
                    <h2 className="text-xs font-bold text-zinc-950">
                      {t.tabOrders} ({data.recentOrders.length})
                    </h2>
                    <button
                      type="button"
                      onClick={() => setSection("orders")}
                      className="text-xs font-semibold text-orange-700 hover:underline cursor-pointer"
                    >
                      {t.navOrders} →
                    </button>
                  </div>
                  <div className="divide-y divide-zinc-100">
                    {data.recentOrders.map((o) => (
                      <Link
                        key={o.id}
                        href={`/orders/${o.id}`}
                        className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-2 text-xs hover:bg-zinc-50 transition-colors"
                      >
                        <div className="flex flex-wrap items-center gap-2.5">
                          <span className="font-mono-num font-semibold text-zinc-950">
                            {o.orderNo}
                          </span>
                          <OrderStatusBadge status={o.status} />
                          <span className="text-zinc-500">
                            {o.buyer.username} → {o.seller.username}
                          </span>
                        </div>
                        <div className="flex items-center gap-2.5">
                          <ChainBadge chain={o.payChain} />
                          <span className="font-mono-num font-semibold text-zinc-950">
                            {o.subtotalUsdt} USDT
                          </span>
                        </div>
                      </Link>
                    ))}
                  </div>
                </div>
              </>
            ))}

          {section === "users" && <AdminUsersPanel onMutate={loadOverview} />}
          {section === "products" && <AdminProductsPanel onMutate={loadOverview} />}
          {section === "categories" && (
            <AdminCategoriesPanel onMutate={loadOverview} />
          )}
          {section === "orders" && <AdminOrdersPanel onMutate={loadOverview} />}
          {section === "ledgers" && <AdminLedgersPanel />}
          {section === "site" && <AdminSitePanel />}
          {section === "settings" && <AdminSettingsPanel onMutate={loadOverview} />}

          {/* Withdrawals Approval Panel */}
          {section === "withdrawals" && (
            <div className="bg-white rounded-xl border border-zinc-200 overflow-hidden px-5">
              {!data || data.withdrawals.length === 0 ? (
                <p className="text-center text-xs text-zinc-400 py-12">
                  {t.emptyWithdrawals}
                </p>
              ) : (
                <div className="divide-y divide-zinc-100">
                  {data.withdrawals.map((w) => (
                    <div key={w.id} className="py-4 space-y-3 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2.5">
                          <ChainBadge chain={w.chain} />
                          <span className="font-semibold text-zinc-950">
                            {w.user.username}
                          </span>
                          <span className="text-zinc-400">{w.user.email}</span>
                        </div>
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md border border-zinc-200 bg-white font-medium text-zinc-800">
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              w.status === "PAID"
                                ? "bg-emerald-600"
                                : w.status === "REJECTED"
                                  ? "bg-rose-600"
                                  : "bg-orange-500"
                            }`}
                          />
                          {w.status === "PAID"
                            ? t.statusPaid
                            : w.status === "REJECTED"
                              ? t.statusRejected
                              : t.statusPending}
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-zinc-600 font-mono-num">
                        <div>
                          {t.appliedPrefix} {w.amountUsdt} USDT ·{" "}
                          {t.netPayoutPrefix}{" "}
                          <strong className="text-orange-600">
                            {w.netAmountUsdt} USDT
                          </strong>
                        </div>
                        <div className="break-all text-zinc-500">
                          {w.toAddress}
                        </div>
                      </div>

                      {w.status === "PENDING" ? (
                        <div className="pt-1 flex flex-col sm:flex-row gap-2">
                          <input
                            type="text"
                            value={txInputs[w.id] ?? ""}
                            onChange={(e) =>
                              setTxInputs((s) => ({
                                ...s,
                                [w.id]: e.target.value,
                              }))
                            }
                            placeholder={t.payoutHashPlaceholder}
                            className="flex-1 px-3 py-2 rounded-lg border border-zinc-300 font-mono-num text-xs outline-none focus:border-zinc-900"
                          />
                          <input
                            type="text"
                            value={noteInputs[w.id] ?? ""}
                            onChange={(e) =>
                              setNoteInputs((s) => ({
                                ...s,
                                [w.id]: e.target.value,
                              }))
                            }
                            placeholder={t.reviewNotePlaceholder}
                            className="sm:w-44 px-3 py-2 rounded-lg border border-zinc-300 text-xs outline-none focus:border-zinc-900"
                          />
                          <button
                            type="button"
                            disabled={busyId === w.id}
                            onClick={() => handleReviewWithdrawal(w.id, "PAID")}
                            className="px-4 py-2 rounded-lg bg-orange-600 hover:bg-orange-700 text-white font-semibold cursor-pointer"
                          >
                            {t.markPaidBtn}
                          </button>
                          <button
                            type="button"
                            disabled={busyId === w.id}
                            onClick={() =>
                              handleReviewWithdrawal(w.id, "REJECTED")
                            }
                            className="px-4 py-2 rounded-lg border border-zinc-300 hover:border-rose-600 hover:text-rose-700 text-zinc-700 font-semibold cursor-pointer"
                          >
                            {t.rejectBtn}
                          </button>
                        </div>
                      ) : (
                        w.payoutTxHash && (
                          <div className="font-mono-num text-orange-700">
                            TxHash: {w.payoutTxHash}
                          </div>
                        )
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Disputes Arbitration Panel */}
          {section === "disputes" && (
            <div className="bg-white rounded-xl border border-zinc-200 overflow-hidden px-5">
              {!data || data.disputes.length === 0 ? (
                <p className="text-center text-xs text-zinc-400 py-12">
                  {t.emptyDisputes}
                </p>
              ) : (
                <div className="divide-y divide-zinc-100">
                  {data.disputes.map((d) => (
                    <div key={d.id} className="py-4 space-y-3 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="font-semibold text-zinc-950 flex items-center gap-2 font-mono-num">
                          <span className="w-1.5 h-1.5 rounded-full bg-rose-600" />
                          {t.orderPrefix} {d.orderNo} · {t.disputeAmountPrefix}{" "}
                          {d.subtotalUsdt} USDT
                        </div>
                        <Link
                          href={`/orders/${d.id}`}
                          className="text-orange-700 font-medium inline-flex items-center gap-0.5 hover:underline"
                        >
                          {t.viewOrder} <ArrowUpRight className="w-3.5 h-3.5" />
                        </Link>
                      </div>

                      <div className="text-zinc-600">
                        {t.buyerLabel} <strong>{d.buyer.username}</strong> vs{" "}
                        {t.sellerLabel} <strong>{d.seller.username}</strong>
                      </div>
                      <div className="bg-zinc-50 rounded-lg p-3 border border-zinc-200 text-zinc-800">
                        {t.refundReasonPrefix}
                        {d.refundReason}
                      </div>

                      <div className="flex flex-col sm:flex-row gap-2">
                        <input
                          type="text"
                          value={noteInputs[d.id] ?? ""}
                          onChange={(e) =>
                            setNoteInputs((s) => ({
                              ...s,
                              [d.id]: e.target.value,
                            }))
                          }
                          placeholder={t.arbitrationPlaceholder}
                          className="flex-1 px-3 py-2 rounded-lg border border-zinc-300 bg-white text-xs outline-none focus:border-zinc-900"
                        />
                        <button
                          type="button"
                          disabled={busyId === d.id}
                          onClick={() => handleResolveDispute(d.id, true)}
                          className="px-4 py-2 rounded-lg bg-orange-600 hover:bg-orange-700 text-white font-semibold cursor-pointer"
                        >
                          {t.approveRefundBtn}
                        </button>
                        <button
                          type="button"
                          disabled={busyId === d.id}
                          onClick={() => handleResolveDispute(d.id, false)}
                          className="px-4 py-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white font-semibold cursor-pointer"
                        >
                          {t.rejectRefundBtn}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
