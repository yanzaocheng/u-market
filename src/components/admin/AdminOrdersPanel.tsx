"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { Search, ArrowUpRight } from "lucide-react";
import { useAuth } from "@/components/providers/AuthProvider";
import { useI18n } from "@/components/providers/I18nProvider";
import { ChainBadge, OrderStatusBadge } from "@/components/ui/Badges";

interface AdminOrderRow {
  id: string;
  orderNo: string;
  status: string;
  productType: string;
  subtotalUsdt: string;
  payAmountUsdt: string;
  payChain: string;
  txHash: string | null;
  createdAt: string;
  buyer?: { id: string; username: string; email?: string };
  seller?: { id: string; username: string; email?: string };
  items?: Array<{ id: string; titleSnapshot: string; quantity: number }>;
}

export function AdminOrdersPanel({ onMutate }: { onMutate?: () => void }) {
  const { toast } = useAuth();
  const { dict, formatDateTime, localizeProduct } = useI18n();
  const t = dict.admin;

  const [orders, setOrders] = useState<AdminOrderRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("ALL");
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (q.trim()) params.set("q", q.trim());
      if (status !== "ALL") params.set("status", status);
      const res = await fetch(`/api/admin/orders?${params.toString()}`, {
        cache: "no-store",
      });
      if (res.ok) {
        const json = await res.json();
        setOrders(json.orders ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, [q, status]);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  const handleForceCancel = async (id: string) => {
    if (!confirm(t.ordersCancelConfirm)) return;
    setBusyId(id);
    try {
      const res = await fetch(`/api/admin/orders/${id}/cancel`, {
        method: "POST",
      });
      const json = await res.json();
      if (!res.ok) {
        toast(json.error || t.actionFailed, "error");
        return;
      }
      toast(t.ordersCancelled, "info");
      await loadOrders();
      onMutate?.();
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="bg-white rounded-xl border border-zinc-200 overflow-hidden">
      <div className="p-4 border-b border-zinc-200 flex flex-col sm:flex-row gap-2.5">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={t.ordersSearchPlaceholder}
            className="w-full pl-9 pr-3 py-2 rounded-lg border border-zinc-200 bg-zinc-50 focus:bg-white focus:border-zinc-900 text-xs outline-none"
          />
        </div>
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="px-3 py-2 rounded-lg border border-zinc-200 bg-white text-xs font-medium text-zinc-700 outline-none cursor-pointer"
        >
          <option value="ALL">{dict.orders.tabAll}</option>
          <option value="PENDING_PAYMENT">{dict.orders.tabPending}</option>
          <option value="PAID">{dict.orders.tabPaid}</option>
          <option value="SHIPPED">{dict.orders.tabShipped}</option>
          <option value="COMPLETED">{dict.orders.tabCompleted}</option>
          <option value="REFUND_REQUESTED">{dict.orders.tabRefund}</option>
          <option value="REFUNDED">{dict.badges.orderStatus.REFUNDED}</option>
          <option value="CANCELLED">{dict.badges.orderStatus.CANCELLED}</option>
          <option value="EXPIRED">{dict.badges.orderStatus.EXPIRED}</option>
        </select>
      </div>

      <div className="divide-y divide-zinc-100">
        {loading ? (
          <div className="py-12 text-center text-xs text-zinc-400">
            {dict.common.loading}
          </div>
        ) : orders.length === 0 ? (
          <div className="py-12 text-center text-xs text-zinc-400">
            {t.ordersEmpty}
          </div>
        ) : (
          orders.map((o) => (
            <div key={o.id} className="p-4 space-y-2 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono-num font-bold text-zinc-950">
                    {o.orderNo}
                  </span>
                  <OrderStatusBadge status={o.status} />
                  <ChainBadge chain={o.payChain} />
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-mono-num font-bold text-sm text-orange-600">
                    {o.subtotalUsdt} USDT
                  </span>
                  <Link
                    href={`/orders/${o.id}`}
                    className="inline-flex items-center gap-0.5 text-orange-700 font-semibold hover:underline"
                  >
                    {t.viewOrder} <ArrowUpRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-zinc-500">
                <div>
                  {t.buyerLabel}:{" "}
                  <strong className="text-zinc-800">{o.buyer?.username}</strong> →{" "}
                  {t.sellerLabel}:{" "}
                  <strong className="text-zinc-800">{o.seller?.username}</strong>
                  {o.items?.[0] && (
                    <span className="ml-2 text-zinc-400">
                      · {localizeProduct(o.items[0].titleSnapshot).title}
                    </span>
                  )}
                </div>
                <span className="font-mono-num text-[11px] text-zinc-400">
                  {formatDateTime(o.createdAt)}
                </span>
              </div>

              {(o.txHash || o.status === "PENDING_PAYMENT") && (
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  {o.txHash ? (
                    <span className="font-mono-num text-[11px] text-zinc-500 break-all">
                      TxHash: {o.txHash}
                    </span>
                  ) : (
                    <span className="font-mono-num text-[11px] text-zinc-400">
                      Payable: {o.payAmountUsdt} USDT
                    </span>
                  )}

                  {o.status === "PENDING_PAYMENT" && (
                    <button
                      type="button"
                      disabled={busyId === o.id}
                      onClick={() => handleForceCancel(o.id)}
                      className="px-2.5 py-1 rounded border border-zinc-200 hover:border-rose-500 text-rose-600 font-medium cursor-pointer"
                    >
                      {t.ordersForceCancel}
                    </button>
                  )}
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
