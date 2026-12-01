"use client";

import React, { Suspense, useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ChevronRight } from "lucide-react";
import { useAuth } from "@/components/providers/AuthProvider";
import { useI18n } from "@/components/providers/I18nProvider";
import { OrderStatusBadge, ChainBadge } from "@/components/ui/Badges";

interface OrderListItem {
  id: string;
  orderNo: string;
  productType: "PHYSICAL" | "VIRTUAL";
  status: string;
  subtotalUsdt: string;
  payAmountUsdt: string;
  payChain: string;
  createdAt: string;
  buyer?: { id: string; username: string };
  seller?: { id: string; username: string };
  items: Array<{
    id: string;
    titleSnapshot: string;
    imageSnapshot: string;
    unitPriceUsdt: string;
    quantity: number;
  }>;
}

function OrdersInner() {
  const searchParams = useSearchParams();
  const initialRole = searchParams.get("role") === "seller" ? "seller" : "buyer";
  const { user, loading: authLoading } = useAuth();
  const { dict, localizeProduct } = useI18n();

  const [role, setRole] = useState<"buyer" | "seller">(initialRole);
  const [status, setStatus] = useState("ALL");
  const [orders, setOrders] = useState<OrderListItem[]>([]);
  const [loading, setLoading] = useState(true);

  const statusTabs = [
    { value: "ALL", label: dict.orders.tabAll },
    { value: "PENDING_PAYMENT", label: dict.orders.tabPending },
    { value: "PAID", label: dict.orders.tabPaid },
    { value: "SHIPPED", label: dict.orders.tabShipped },
    { value: "COMPLETED", label: dict.orders.tabCompleted },
    { value: "REFUND_REQUESTED", label: dict.orders.tabRefund },
  ];

  const loadOrders = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/orders?role=${role}&status=${status}`, {
        cache: "no-store",
      });
      if (res.ok) {
        const json = await res.json();
        setOrders(json.orders ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, [role, status]);

  useEffect(() => {
    if (user) loadOrders();
    else if (!authLoading) setLoading(false);
  }, [user, authLoading, loadOrders]);

  if (!authLoading && !user) {
    return (
      <div className="max-w-md mx-auto px-4 py-16 text-center">
        <p className="font-semibold text-zinc-900">{dict.orders.needLogin}</p>
        <Link
          href="/auth/login?next=/orders"
          className="inline-block mt-4 px-5 py-2.5 rounded-lg bg-zinc-900 text-white text-xs font-semibold"
        >
          {dict.common.loginNow}
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 pt-5 sm:pt-8 pb-12">
      <div className="flex items-center justify-between pb-4 border-b border-zinc-200">
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-zinc-950">
          {dict.orders.pageTitle}
        </h1>

        <div className="inline-flex bg-zinc-100 rounded-lg p-0.5 text-xs font-medium">
          <button
            type="button"
            onClick={() => setRole("buyer")}
            className={`px-3.5 py-1.5 rounded-md transition-colors cursor-pointer ${
              role === "buyer"
                ? "bg-white text-zinc-950 font-semibold shadow-2xs"
                : "text-zinc-500 hover:text-zinc-900"
            }`}
          >
            {dict.orders.roleBuyer}
          </button>
          <button
            type="button"
            onClick={() => setRole("seller")}
            className={`px-3.5 py-1.5 rounded-md transition-colors cursor-pointer ${
              role === "seller"
                ? "bg-white text-zinc-950 font-semibold shadow-2xs"
                : "text-zinc-500 hover:text-zinc-900"
            }`}
          >
            {dict.orders.roleSeller}
          </button>
        </div>
      </div>

      <div className="flex gap-5 border-b border-zinc-200 overflow-x-auto no-scrollbar mb-5">
        {statusTabs.map((t) => (
          <button
            key={t.value}
            type="button"
            onClick={() => setStatus(t.value)}
            className={`shrink-0 py-3 text-xs sm:text-sm border-b-2 transition-colors cursor-pointer ${
              status === t.value
                ? "border-orange-600 text-zinc-950 font-semibold"
                : "border-transparent text-zinc-500 hover:text-zinc-900"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="py-12 text-center text-sm text-zinc-400">
          {dict.orders.loading}
        </div>
      ) : orders.length === 0 ? (
        <div className="bg-white rounded-xl border border-zinc-200 py-14 px-4 text-center">
          <p className="font-semibold text-zinc-900">
            {role === "buyer" ? dict.orders.emptyBuyer : dict.orders.emptySeller}
          </p>
          <Link
            href={role === "buyer" ? "/" : "/sell"}
            className="inline-block mt-4 px-5 py-2 rounded-lg bg-zinc-900 text-white text-xs font-semibold"
          >
            {role === "buyer" ? dict.orders.goShop : dict.orders.goSell}
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          {orders.map((order) => (
            <Link
              key={order.id}
              href={`/orders/${order.id}`}
              className="block bg-white rounded-xl border border-zinc-200 hover:border-zinc-400 p-4 sm:p-5 transition-colors"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-zinc-100 text-xs">
                <div className="flex items-center gap-2 text-zinc-500">
                  <span className="font-mono-num font-semibold text-zinc-900">
                    {order.orderNo}
                  </span>
                  <span className="text-zinc-300">·</span>
                  <span>
                    {role === "buyer"
                      ? `${dict.orders.sellerPrefix}${order.seller?.username}`
                      : `${dict.orders.buyerPrefix}${order.buyer?.username}`}
                  </span>
                </div>
                <OrderStatusBadge status={order.status} />
              </div>

              <div className="py-3.5 space-y-2.5">
                {order.items.map((it) => {
                  const locTitle = localizeProduct(it.titleSnapshot).title;
                  return (
                    <div key={it.id} className="flex items-center gap-3.5">
                      <img
                        src={it.imageSnapshot}
                        alt={locTitle}
                        className="w-14 h-14 rounded-lg object-cover bg-zinc-100 border border-zinc-200/70 shrink-0"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="text-xs sm:text-sm font-medium text-zinc-950 line-clamp-1">
                          {locTitle}
                        </div>
                        <div className="font-mono-num text-xs text-zinc-500 mt-0.5">
                          {it.unitPriceUsdt} USDT × {it.quantity}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="pt-3 border-t border-zinc-100 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ChainBadge chain={order.payChain} />
                  <span className="font-mono-num text-sm font-bold text-zinc-950">
                    {order.status === "PENDING_PAYMENT"
                      ? `${order.payAmountUsdt} USDT`
                      : `${order.subtotalUsdt} USDT`}
                  </span>
                </div>
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-orange-700">
                  {order.status === "PENDING_PAYMENT" && role === "buyer"
                    ? dict.orders.ctaPay
                    : order.status === "PAID" && role === "seller"
                      ? dict.orders.ctaShip
                      : order.status === "SHIPPED" && role === "buyer"
                        ? dict.orders.ctaReceive
                        : dict.orders.ctaDetail}
                  <ChevronRight className="w-4 h-4" />
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

export default function OrdersPage() {
  return (
    <Suspense fallback={<div className="p-10 text-center text-sm text-zinc-400">Loading...</div>}>
      <OrdersInner />
    </Suspense>
  );
}
