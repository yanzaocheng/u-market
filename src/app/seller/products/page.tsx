"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { Plus, ExternalLink } from "lucide-react";
import { useAuth } from "@/components/providers/AuthProvider";
import { useI18n } from "@/components/providers/I18nProvider";
import { AdminTradeBlockedCard } from "@/components/ui/AdminTradeBlockedCard";
import { ProductTypeBadge } from "@/components/ui/Badges";

interface SellerProduct {
  id: string;
  title: string;
  images: string[];
  productType: "PHYSICAL" | "VIRTUAL";
  virtualDeliveryMode: "AUTO_STOCK" | "MANUAL" | null;
  priceUsdt: string;
  stock: number;
  status: string;
  salesCount: number;
  viewCount: number;
  unusedVirtualStockCount?: number;
}

export default function SellerProductsPage() {
  const { user, loading: authLoading, toast } = useAuth();
  const { dict, localizeProduct } = useI18n();
  const [products, setProducts] = useState<SellerProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [restockId, setRestockId] = useState<string | null>(null);
  const [restockKeys, setRestockKeys] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadMine = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/products?mine=true", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setProducts(data.products ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user) loadMine();
    else if (!authLoading) setLoading(false);
  }, [user, authLoading, loadMine]);

  const toggleStatus = async (p: SellerProduct) => {
    setBusyId(p.id);
    try {
      const nextStatus = p.status === "ACTIVE" ? "PAUSED" : "ACTIVE";
      const res = await fetch(`/api/products/${p.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast(json.error || dict.seller.updateFailed, "error");
        return;
      }
      toast(
        nextStatus === "ACTIVE" ? dict.seller.toastResumed : dict.seller.toastPaused,
        "success"
      );
      loadMine();
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm(dict.seller.confirmDelete)) return;
    setBusyId(id);
    try {
      const res = await fetch(`/api/products/${id}`, { method: "DELETE" });
      if (res.ok) {
        toast(dict.seller.toastRemoved, "info");
        loadMine();
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleAppendKeys = async (productId: string) => {
    const lines = restockKeys
      .split("\n")
      .map((s) => s.trim())
      .filter(Boolean);
    if (lines.length === 0) {
      toast(dict.seller.toastRestockEmpty, "error");
      return;
    }
    setBusyId(productId);
    try {
      const res = await fetch(`/api/products/${productId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ appendVirtualStockItems: lines }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast(json.error || dict.seller.restockFailed, "error");
        return;
      }
      toast(
        `${dict.seller.toastRestockPrefix} ${lines.length} ${dict.seller.toastRestockSuffix}`,
        "success"
      );
      setRestockId(null);
      setRestockKeys("");
      loadMine();
    } finally {
      setBusyId(null);
    }
  };

  if (!authLoading && !user) {
    return (
      <div className="max-w-md mx-auto px-4 py-16 text-center">
        <p className="font-semibold text-zinc-900">{dict.seller.needLogin}</p>
        <Link
          href="/auth/login?next=/seller/products"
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
    <div className="max-w-5xl mx-auto px-4 sm:px-6 pt-5 sm:pt-8 pb-12">
      <div className="flex flex-wrap items-end justify-between gap-3 pb-4 border-b border-zinc-200 mb-5">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-zinc-950">
            {dict.seller.pageTitle}
          </h1>
          <p className="text-xs text-zinc-500 mt-1">{dict.seller.pageSub}</p>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href="/orders?role=seller"
            className="px-3.5 py-2 rounded-lg bg-white border border-zinc-200 hover:border-zinc-900 text-xs font-medium text-zinc-800"
          >
            {dict.seller.soldOrdersBtn}
          </Link>
          <Link
            href="/sell"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-semibold"
          >
            <Plus className="w-3.5 h-3.5" />
            {dict.seller.publishNewBtn}
          </Link>
        </div>
      </div>

      {loading ? (
        <div className="text-center py-12 text-sm text-zinc-400">
          {dict.seller.loadingList}
        </div>
      ) : products.length === 0 ? (
        <div className="bg-white rounded-xl border border-zinc-200 py-14 px-4 text-center">
          <p className="font-semibold text-zinc-900">{dict.seller.emptyTitle}</p>
          <p className="text-xs text-zinc-500 mt-1">{dict.seller.emptyDesc}</p>
          <Link
            href="/sell"
            className="inline-flex items-center gap-1.5 mt-4 px-5 py-2 rounded-lg bg-zinc-900 text-white text-xs font-semibold"
          >
            <Plus className="w-3.5 h-3.5" /> {dict.seller.emptyBtn}
          </Link>
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-zinc-200 divide-y divide-zinc-200">
          {products.map((p) => {
            const locTitle = localizeProduct(p.title).title;
            return (
              <div key={p.id} className="p-4 sm:p-5">
                <div className="flex gap-4">
                  <img
                    src={p.images[0] || "/icon.svg"}
                    alt={locTitle}
                    className="w-20 h-20 rounded-lg object-cover bg-zinc-100 border border-zinc-200/70 shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 mb-1">
                      <ProductTypeBadge
                        productType={p.productType}
                        virtualDeliveryMode={p.virtualDeliveryMode}
                      />
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-zinc-600">
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            p.status === "ACTIVE"
                              ? "bg-emerald-600"
                              : p.status === "SOLD_OUT"
                                ? "bg-rose-500"
                                : "bg-zinc-400"
                          }`}
                        />
                        {p.status === "ACTIVE"
                          ? dict.seller.statusActive
                          : p.status === "SOLD_OUT"
                            ? dict.seller.statusSoldOut
                            : dict.seller.statusPaused}
                      </span>
                    </div>

                    <Link
                      href={`/products/${p.id}`}
                      className="font-semibold text-sm sm:text-base text-zinc-950 hover:text-orange-700 line-clamp-1 inline-flex items-center gap-1"
                    >
                      {locTitle}
                      <ExternalLink className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                    </Link>

                    <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 font-mono-num text-xs text-zinc-500">
                      <span className="font-bold text-zinc-950 text-sm">
                        {p.priceUsdt} USDT
                      </span>
                      <span>
                        {dict.seller.stock} {p.stock}
                      </span>
                      <span>
                        {dict.seller.sold} {p.salesCount}
                      </span>
                      <span>
                        {dict.seller.views} {p.viewCount}
                      </span>
                      {p.virtualDeliveryMode === "AUTO_STOCK" && (
                        <span className="text-orange-700 font-medium">
                          {dict.seller.availableKeys}{" "}
                          {p.unusedVirtualStockCount ?? p.stock}
                        </span>
                      )}
                    </div>

                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={busyId === p.id}
                        onClick={() => toggleStatus(p)}
                        className="px-3 py-1.5 rounded-lg border border-zinc-200 hover:border-zinc-900 text-zinc-700 text-xs font-medium cursor-pointer"
                      >
                        {p.status === "ACTIVE"
                          ? dict.seller.pauseBtn
                          : dict.seller.resumeBtn}
                      </button>

                      {p.productType === "VIRTUAL" &&
                        p.virtualDeliveryMode === "AUTO_STOCK" && (
                          <button
                            type="button"
                            onClick={() =>
                              setRestockId(restockId === p.id ? null : p.id)
                            }
                            className="px-3 py-1.5 rounded-lg border border-orange-200 bg-orange-50/50 hover:bg-orange-50 text-orange-700 text-xs font-medium cursor-pointer"
                          >
                            {dict.seller.restockBtn}
                          </button>
                        )}

                      <button
                        type="button"
                        disabled={busyId === p.id}
                        onClick={() => handleDelete(p.id)}
                        className="px-3 py-1.5 rounded-lg text-zinc-400 hover:text-rose-600 text-xs font-medium cursor-pointer"
                      >
                        {dict.common.delete}
                      </button>
                    </div>
                  </div>
                </div>

                {restockId === p.id && (
                  <div className="mt-4 pt-4 border-t border-zinc-100 space-y-2">
                    <label className="block text-xs font-semibold text-zinc-900">
                      {dict.seller.restockLabel}
                    </label>
                    <textarea
                      rows={3}
                      value={restockKeys}
                      onChange={(e) => setRestockKeys(e.target.value)}
                      placeholder={"NEW-KEY-0001\nNEW-KEY-0002"}
                      className="w-full px-3 py-2 rounded-lg border border-zinc-300 font-mono-num text-xs outline-none focus:border-zinc-900"
                    />
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setRestockId(null)}
                        className="px-3 py-1.5 text-xs text-zinc-500 cursor-pointer"
                      >
                        {dict.common.cancel}
                      </button>
                      <button
                        type="button"
                        disabled={busyId === p.id}
                        onClick={() => handleAppendKeys(p.id)}
                        className="px-4 py-1.5 rounded-lg bg-zinc-900 text-white text-xs font-semibold hover:bg-zinc-800 cursor-pointer"
                      >
                        {dict.seller.restockConfirm}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
