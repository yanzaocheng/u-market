"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Trash2, Minus, Plus, ArrowRight } from "lucide-react";
import { useAuth } from "@/components/providers/AuthProvider";
import { useI18n } from "@/components/providers/I18nProvider";
import { AdminTradeBlockedCard } from "@/components/ui/AdminTradeBlockedCard";
import { ProductTypeBadge } from "@/components/ui/Badges";

interface CartGroup {
  groupKey: string;
  seller: { id: string; username: string };
  productType: "PHYSICAL" | "VIRTUAL";
  subtotalUsdt: string;
  items: Array<{
    id: string;
    productId: string;
    quantity: number;
    title: string;
    image: string;
    priceUsdt: string;
    stock: number;
    status: string;
    productType: "PHYSICAL" | "VIRTUAL";
    virtualDeliveryMode: string | null;
  }>;
}

export default function CartPage() {
  const router = useRouter();
  const { user, loading: authLoading, refreshAuth, toast } = useAuth();
  const { dict, localizeProduct } = useI18n();
  const [groups, setGroups] = useState<CartGroup[]>([]);
  const [loading, setLoading] = useState(true);

  const loadCart = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/cart", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setGroups(data.groups ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user) loadCart();
    else if (!authLoading) setLoading(false);
  }, [user, authLoading, loadCart]);

  const updateQty = async (itemId: string, quantity: number) => {
    if (quantity < 1) return;
    const res = await fetch(`/api/cart/${itemId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ quantity }),
    });
    const json = await res.json();
    if (!res.ok) {
      toast(json.error || dict.cart.updateFailed, "error");
      return;
    }
    await Promise.all([loadCart(), refreshAuth()]);
  };

  const removeItem = async (itemId: string) => {
    const res = await fetch(`/api/cart/${itemId}`, { method: "DELETE" });
    if (res.ok) {
      toast(dict.cart.removed, "info");
      await Promise.all([loadCart(), refreshAuth()]);
    }
  };

  if (!authLoading && !user) {
    return (
      <div className="max-w-md mx-auto px-4 py-16 text-center">
        <p className="font-semibold text-zinc-900">{dict.cart.needLogin}</p>
        <Link
          href="/auth/login?next=/cart"
          className="inline-block mt-4 px-5 py-2.5 rounded-lg bg-zinc-900 text-white text-xs font-semibold"
        >
          {dict.common.goLogin}
        </Link>
      </div>
    );
  }

  if (!authLoading && user?.role === "ADMIN") {
    return <AdminTradeBlockedCard />;
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 pt-5 sm:pt-8 pb-12">
      <div className="pb-4 border-b border-zinc-200 mb-5">
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-zinc-950">
          {dict.cart.pageTitle}
        </h1>
        <p className="text-xs text-zinc-500 mt-1">{dict.cart.pageSub}</p>
      </div>

      {loading ? (
        <div className="py-12 text-center text-sm text-zinc-400">
          {dict.cart.loading}
        </div>
      ) : groups.length === 0 ? (
        <div className="bg-white rounded-xl border border-zinc-200 py-16 px-4 text-center">
          <p className="font-semibold text-zinc-900">{dict.cart.emptyTitle}</p>
          <p className="text-xs text-zinc-500 mt-1">{dict.cart.emptyDesc}</p>
          <Link
            href="/"
            className="inline-block mt-4 px-5 py-2 rounded-lg bg-zinc-900 text-white text-xs font-semibold"
          >
            {dict.cart.browseBtn}
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {groups.map((grp) => (
            <div
              key={grp.groupKey}
              className="bg-white rounded-xl border border-zinc-200 overflow-hidden"
            >
              <div className="px-5 py-3 bg-zinc-50 border-b border-zinc-200 flex items-center justify-between">
                <span className="text-xs sm:text-sm font-semibold text-zinc-900">
                  {dict.cart.sellerPrefix}
                  {grp.seller.username}
                </span>
                <ProductTypeBadge productType={grp.productType} />
              </div>

              <div className="divide-y divide-zinc-100">
                {grp.items.map((item) => {
                  const locTitle = localizeProduct(item.title).title;
                  return (
                    <div key={item.id} className="p-4 sm:p-5 flex items-center gap-4">
                      <Link href={`/products/${item.productId}`} className="shrink-0">
                        <img
                          src={item.image}
                          alt={locTitle}
                          className="w-16 h-16 sm:w-20 sm:h-20 rounded-lg object-cover bg-zinc-100 border border-zinc-200/70"
                        />
                      </Link>

                      <div className="flex-1 min-w-0">
                        <Link
                          href={`/products/${item.productId}`}
                          className="text-xs sm:text-sm font-medium text-zinc-950 line-clamp-2 hover:text-orange-700"
                        >
                          {locTitle}
                        </Link>
                        <div className="mt-2 flex items-center justify-between gap-2">
                          <span className="font-mono-num text-sm sm:text-base font-bold text-zinc-950">
                            {item.priceUsdt}{" "}
                            <span className="text-xs font-normal text-zinc-500">
                              USDT
                            </span>
                          </span>

                          <div className="flex items-center gap-2">
                            <div className="inline-flex items-center border border-zinc-200 rounded-lg">
                              <button
                                type="button"
                                onClick={() => updateQty(item.id, item.quantity - 1)}
                                className="p-1.5 hover:bg-zinc-100 cursor-pointer"
                              >
                                <Minus className="w-3.5 h-3.5" />
                              </button>
                              <span className="w-8 text-center font-mono-num text-xs font-semibold">
                                {item.quantity}
                              </span>
                              <button
                                type="button"
                                onClick={() => updateQty(item.id, item.quantity + 1)}
                                className="p-1.5 hover:bg-zinc-100 cursor-pointer"
                              >
                                <Plus className="w-3.5 h-3.5" />
                              </button>
                            </div>

                            <button
                              type="button"
                              onClick={() => removeItem(item.id)}
                              className="p-1.5 text-zinc-400 hover:text-rose-600 cursor-pointer"
                              title={dict.common.delete}
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="px-5 py-3.5 bg-zinc-50 border-t border-zinc-200 flex items-center justify-between gap-3">
                <div className="text-xs sm:text-sm">
                  <span className="text-zinc-500">{dict.cart.groupSubtotal}</span>
                  <span className="font-mono-num text-base font-bold text-zinc-950">
                    {grp.subtotalUsdt} USDT
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    router.push(
                      `/checkout?groupKey=${encodeURIComponent(grp.groupKey)}`
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-orange-600 hover:bg-orange-700 text-white text-xs sm:text-sm font-semibold cursor-pointer"
                >
                  {dict.cart.checkoutBtn}
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
