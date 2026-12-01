"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { Search, ExternalLink } from "lucide-react";
import { useAuth } from "@/components/providers/AuthProvider";
import { useI18n } from "@/components/providers/I18nProvider";
import { ProductTypeBadge } from "@/components/ui/Badges";

interface AdminProductRow {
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
  seller?: { id: string; username: string };
  category?: { id: string; slug: string; name: string };
  unusedVirtualStockCount?: number;
}

export function AdminProductsPanel({ onMutate }: { onMutate?: () => void }) {
  const { toast } = useAuth();
  const { dict, tCategory, localizeProduct } = useI18n();
  const t = dict.admin;

  const [products, setProducts] = useState<AdminProductRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [typeFilter, setTypeFilter] = useState("ALL");
  const [busyId, setBusyId] = useState<string | null>(null);

  const [editId, setEditId] = useState<string | null>(null);
  const [editPrice, setEditPrice] = useState("");
  const [editStock, setEditStock] = useState("");

  const loadProducts = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (q.trim()) params.set("q", q.trim());
      if (statusFilter !== "ALL") params.set("status", statusFilter);
      if (typeFilter !== "ALL") params.set("type", typeFilter);
      const res = await fetch(`/api/admin/products?${params.toString()}`, {
        cache: "no-store",
      });
      if (res.ok) {
        const json = await res.json();
        setProducts(json.products ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, [q, statusFilter, typeFilter]);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  const patchProduct = async (id: string, payload: Record<string, unknown>) => {
    setBusyId(id);
    try {
      const res = await fetch(`/api/admin/products/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        toast(json.error || t.actionFailed, "error");
        return false;
      }
      toast(t.productsUpdated, "success");
      await loadProducts();
      onMutate?.();
      return true;
    } finally {
      setBusyId(null);
    }
  };

  const openQuickEdit = (p: AdminProductRow) => {
    if (editId === p.id) {
      setEditId(null);
      return;
    }
    setEditId(p.id);
    setEditPrice(p.priceUsdt);
    setEditStock(String(p.stock));
  };

  return (
    <div className="bg-white rounded-xl border border-zinc-200 overflow-hidden">
      {/* Toolbar */}
      <div className="p-4 border-b border-zinc-200 flex flex-col sm:flex-row gap-2.5">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={t.productsSearchPlaceholder}
            className="w-full pl-9 pr-3 py-2 rounded-lg border border-zinc-200 bg-zinc-50 focus:bg-white focus:border-zinc-900 text-xs outline-none"
          />
        </div>
        <div className="flex gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 rounded-lg border border-zinc-200 bg-white text-xs font-medium text-zinc-700 outline-none cursor-pointer"
          >
            <option value="ALL">{t.productsStatusAll}</option>
            <option value="ACTIVE">{t.productsStatusActive}</option>
            <option value="PAUSED">{t.productsStatusPaused}</option>
            <option value="SOLD_OUT">{t.productsStatusSoldOut}</option>
            <option value="REMOVED">{t.productsStatusRemoved}</option>
          </select>
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="px-3 py-2 rounded-lg border border-zinc-200 bg-white text-xs font-medium text-zinc-700 outline-none cursor-pointer"
          >
            <option value="ALL">{t.productsTypeAll}</option>
            <option value="PHYSICAL">{dict.store.typePhysical}</option>
            <option value="VIRTUAL">{dict.store.typeVirtual}</option>
          </select>
        </div>
      </div>

      {/* Product Rows */}
      <div className="divide-y divide-zinc-100">
        {loading ? (
          <div className="py-12 text-center text-xs text-zinc-400">
            {dict.common.loading}
          </div>
        ) : products.length === 0 ? (
          <div className="py-12 text-center text-xs text-zinc-400">
            {t.productsEmpty}
          </div>
        ) : (
          products.map((p) => {
            const locTitle = localizeProduct(p.title).title;
            return (
              <div key={p.id} className="p-4 space-y-3 text-xs">
                <div className="flex gap-3.5">
                  <img
                    src={p.images[0] || "/icon.svg"}
                    alt={locTitle}
                    className="w-16 h-16 rounded-lg object-cover bg-zinc-100 border border-zinc-200/70 shrink-0"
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
                              : p.status === "PAUSED"
                                ? "bg-amber-500"
                                : p.status === "SOLD_OUT"
                                  ? "bg-zinc-400"
                                  : "bg-rose-600"
                          }`}
                        />
                        {p.status}
                      </span>
                      {p.category && (
                        <span className="text-[11px] text-zinc-400">
                          {tCategory(p.category.slug, p.category.name)}
                        </span>
                      )}
                    </div>

                    <Link
                      href={`/products/${p.id}`}
                      className="font-semibold text-sm text-zinc-950 hover:text-orange-700 inline-flex items-center gap-1 line-clamp-1"
                    >
                      {locTitle}
                      <ExternalLink className="w-3 h-3 text-zinc-400 shrink-0" />
                    </Link>

                    <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 font-mono-num text-zinc-500">
                      <span className="font-bold text-orange-600">
                        {p.priceUsdt} USDT
                      </span>
                      <span>
                        {t.sellerLabel}: {p.seller?.username}
                      </span>
                      <span>
                        {dict.seller.stock}: {p.stock}
                      </span>
                      <span>
                        {dict.seller.sold}: {p.salesCount}
                      </span>
                    </div>

                    <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                      {p.status === "ACTIVE" ? (
                        <button
                          type="button"
                          disabled={busyId === p.id}
                          onClick={() => patchProduct(p.id, { status: "PAUSED" })}
                          className="px-2.5 py-1.5 rounded-lg border border-zinc-200 hover:border-amber-600 text-zinc-700 font-medium cursor-pointer"
                        >
                          {t.productsForcePause}
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={busyId === p.id}
                          onClick={() => patchProduct(p.id, { status: "ACTIVE" })}
                          className="px-2.5 py-1.5 rounded-lg border border-emerald-300 bg-emerald-50/50 text-emerald-800 font-semibold cursor-pointer"
                        >
                          {t.productsActivate}
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => openQuickEdit(p)}
                        className="px-2.5 py-1.5 rounded-lg border border-zinc-200 hover:border-zinc-900 text-zinc-700 font-medium cursor-pointer"
                      >
                        {t.productsEditQuick}
                      </button>

                      {p.status !== "REMOVED" && (
                        <button
                          type="button"
                          disabled={busyId === p.id}
                          onClick={() => patchProduct(p.id, { status: "REMOVED" })}
                          className="px-2.5 py-1.5 rounded-lg text-zinc-400 hover:text-rose-600 font-medium cursor-pointer"
                        >
                          {t.productsRemove}
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {editId === p.id && (
                  <div className="p-3 rounded-lg bg-zinc-50 border border-zinc-200 flex flex-wrap items-center gap-2">
                    <label className="text-zinc-600 font-medium">USDT</label>
                    <input
                      type="number"
                      step="0.01"
                      min="0.1"
                      value={editPrice}
                      onChange={(e) => setEditPrice(e.target.value)}
                      className="w-28 px-2.5 py-1.5 rounded-lg border border-zinc-300 bg-white font-mono-num outline-none focus:border-zinc-900"
                    />
                    <label className="text-zinc-600 font-medium ml-2">
                      {dict.seller.stock}
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={editStock}
                      onChange={(e) => setEditStock(e.target.value)}
                      className="w-24 px-2.5 py-1.5 rounded-lg border border-zinc-300 bg-white font-mono-num outline-none focus:border-zinc-900"
                    />
                    <button
                      type="button"
                      disabled={busyId === p.id}
                      onClick={async () => {
                        const ok = await patchProduct(p.id, {
                          priceUsdt: editPrice,
                          stock: Number(editStock) || 0,
                        });
                        if (ok) setEditId(null);
                      }}
                      className="px-4 py-1.5 rounded-lg bg-orange-600 hover:bg-orange-700 text-white font-semibold cursor-pointer"
                    >
                      {t.productsSaveQuick}
                    </button>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
