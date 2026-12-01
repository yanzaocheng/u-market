"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { useSearchParams, useRouter } from "next/navigation";
import { X, ArrowUpRight } from "lucide-react";
import { useAuth } from "@/components/providers/AuthProvider";
import { useI18n } from "@/components/providers/I18nProvider";
import { ProductCard, type ProductCardItem } from "@/components/products/ProductCard";

interface Category {
  id: string;
  slug: string;
  name: string;
  icon: string;
}

export function MarketplaceClient({
  initialCategories,
  initialProducts,
}: {
  initialCategories: Category[];
  initialProducts: ProductCardItem[];
}) {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { user } = useAuth();
  const { dict, tCategory } = useI18n();
  const isAdmin = user?.role === "ADMIN";

  const urlQuery = searchParams.get("q") || "";
  const [category, setCategory] = useState(searchParams.get("category") || "all");
  const [productType, setProductType] = useState(searchParams.get("type") || "");
  const [sort, setSort] = useState(searchParams.get("sort") || "latest");
  const [products, setProducts] = useState<ProductCardItem[]>(initialProducts);
  const [loading, setLoading] = useState(false);

  const fetchProducts = useCallback(
    async (opts: { q: string; cat: string; type: string; sortBy: string }) => {
      setLoading(true);
      try {
        const params = new URLSearchParams();
        if (opts.q) params.set("q", opts.q);
        if (opts.cat && opts.cat !== "all") params.set("category", opts.cat);
        if (opts.type) params.set("type", opts.type);
        if (opts.sortBy) params.set("sort", opts.sortBy);

        const res = await fetch(`/api/products?${params.toString()}`, {
          cache: "no-store",
        });
        if (res.ok) {
          const data = await res.json();
          setProducts(data.products ?? []);
        }
      } finally {
        setLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    fetchProducts({
      q: urlQuery,
      cat: category,
      type: productType,
      sortBy: sort,
    });
  }, [urlQuery, category, productType, sort, fetchProducts]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6">
      {/* Compact Asymmetric Editorial Masthead */}
      <section className="py-5 sm:py-7 border-b border-zinc-200 grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-8 items-end">
        <div className="lg:col-span-7">
          <div className="flex items-center gap-2 text-xs font-semibold text-orange-700 mb-2">
            <span className="w-1.5 h-1.5 rounded-full bg-orange-600" />
            <span>{dict.store.eyebrow}</span>
          </div>
          <h1 className="text-[22px] sm:text-[28px] font-bold tracking-tight text-zinc-950 leading-[1.2]">
            {dict.store.headline}
          </h1>
          <p className="text-xs sm:text-sm text-zinc-500 mt-1.5 max-w-[58ch] leading-relaxed">
            {dict.store.subtitle}
          </p>
        </div>

        {/* Hairline Factual Escrow Spec Strip */}
        <div className="lg:col-span-5">
          <div className="bg-white border border-zinc-200 rounded-xl grid grid-cols-3 divide-x divide-zinc-200">
            <div className="px-3 py-2.5 sm:px-4 sm:py-3">
              <div className="text-[11px] text-zinc-500">
                {dict.store.specNetworksLabel}
              </div>
              <div className="font-mono-num text-xs sm:text-sm font-semibold text-zinc-950 mt-0.5">
                {dict.store.specNetworksValue}
              </div>
              <div className="font-mono-num text-[10px] text-zinc-400 truncate mt-0.5">
                TRC20·BSC·POL·ETH
              </div>
            </div>
            <div className="px-3 py-2.5 sm:px-4 sm:py-3">
              <div className="text-[11px] text-zinc-500">
                {dict.store.specFeeLabel}
              </div>
              <div className="font-mono-num text-xs sm:text-sm font-semibold text-zinc-950 mt-0.5">
                {dict.store.specFeeValue}
              </div>
              <div className="text-[10px] text-zinc-400 mt-0.5">
                {dict.store.specFeeSub}
              </div>
            </div>
            <div className="px-3 py-2.5 sm:px-4 sm:py-3">
              <div className="text-[11px] text-zinc-500">
                {dict.store.specActiveLabel}
              </div>
              <div className="font-mono-num text-xs sm:text-sm font-semibold text-zinc-950 mt-0.5">
                {products.length} {dict.common.units}
              </div>
              <Link
                href={isAdmin ? "/admin" : "/sell"}
                className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-orange-600 hover:underline mt-0.5"
              >
                {isAdmin ? dict.nav.admin : dict.store.specActiveCta}{" "}
                <ArrowUpRight className="w-3 h-3" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Active Search Query Notice */}
      {urlQuery && (
        <div className="mt-4 flex items-center justify-between bg-white border border-zinc-200 rounded-xl px-4 py-2.5 text-xs sm:text-sm">
          <span className="text-zinc-700">
            {dict.store.searchResultPrefix}
            <strong className="font-semibold text-zinc-950">“{urlQuery}”</strong>
            <span className="font-mono-num text-zinc-400 ml-2">({products.length})</span>
          </span>
          <button
            type="button"
            onClick={() => router.push("/")}
            className="inline-flex items-center gap-1 text-xs font-medium text-zinc-500 hover:text-zinc-950 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" /> {dict.common.clear}
          </button>
        </div>
      )}

      {/* Unified Single-Row Category Underline Tabs + Inline Type/Sort Controls */}
      <div className="border-b border-zinc-200 pt-2 flex flex-col md:flex-row md:items-center md:justify-between gap-2.5">
        <div className="flex items-center gap-5 overflow-x-auto no-scrollbar -mb-px">
          <button
            type="button"
            onClick={() => setCategory("all")}
            className={`shrink-0 py-3 text-xs sm:text-sm border-b-2 transition-colors cursor-pointer ${
              category === "all"
                ? "border-orange-600 text-zinc-950 font-semibold"
                : "border-transparent text-zinc-500 hover:text-zinc-900 font-medium"
            }`}
          >
            {dict.common.all}
          </button>
          {initialCategories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setCategory(cat.slug)}
              className={`shrink-0 py-3 text-xs sm:text-sm border-b-2 transition-colors cursor-pointer ${
                category === cat.slug
                  ? "border-orange-600 text-zinc-950 font-semibold"
                  : "border-transparent text-zinc-500 hover:text-zinc-900 font-medium"
              }`}
            >
              {tCategory(cat.slug, cat.name)}
            </button>
          ))}
        </div>

        {/* Compact Type Switch + Borderless Sort */}
        <div className="flex items-center justify-between md:justify-end gap-3 pb-2.5 md:pb-0 shrink-0">
          <div className="inline-flex items-center bg-zinc-100 rounded-lg p-0.5 text-xs">
            {[
              { value: "", label: dict.store.typeAll },
              { value: "PHYSICAL", label: dict.store.typePhysical },
              { value: "VIRTUAL", label: dict.store.typeVirtual },
            ].map((opt) => (
              <button
                key={opt.value || "all"}
                type="button"
                onClick={() => setProductType(opt.value)}
                className={`px-2.5 py-1 rounded-md font-medium transition-colors cursor-pointer ${
                  productType === opt.value
                    ? "bg-white text-zinc-950 shadow-2xs"
                    : "text-zinc-500 hover:text-zinc-900"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="h-4 w-px bg-zinc-200 hidden sm:block" />

          <select
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            aria-label={dict.store.sortLabel}
            className="bg-transparent text-xs font-medium text-zinc-700 hover:text-zinc-950 py-1 pr-1 outline-none cursor-pointer"
          >
            <option value="latest">{dict.store.sortLatest}</option>
            <option value="sales">{dict.store.sortSales}</option>
            <option value="price_asc">{dict.store.sortPriceAsc}</option>
            <option value="price_desc">{dict.store.sortPriceDesc}</option>
          </select>
        </div>
      </div>

      {/* Gallery-Clean Product Grid */}
      <div className="pt-5 sm:pt-6">
        {loading ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-x-4 gap-y-7 sm:gap-x-6 sm:gap-y-9">
            {Array.from({ length: 8 }).map((_, idx) => (
              <div key={idx} className="animate-pulse">
                <div className="aspect-square rounded-xl bg-zinc-200/70" />
                <div className="pt-2.5 space-y-2">
                  <div className="h-3 bg-zinc-200/70 rounded w-1/2" />
                  <div className="h-4 bg-zinc-200/70 rounded w-5/6" />
                  <div className="h-4 bg-zinc-200/70 rounded w-1/3" />
                </div>
              </div>
            ))}
          </div>
        ) : products.length === 0 ? (
          <div className="bg-white rounded-xl border border-zinc-200 py-16 px-4 text-center">
            <p className="text-sm font-semibold text-zinc-900">
              {dict.store.emptyTitle}
            </p>
            <p className="text-xs text-zinc-500 mt-1.5">{dict.store.emptyDesc}</p>
            <Link
              href="/sell"
              className="inline-flex items-center gap-1.5 mt-5 px-4 py-2 rounded-lg bg-zinc-900 text-white text-xs font-semibold hover:bg-zinc-800 transition-colors"
            >
              {dict.nav.publishFull}
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-x-4 gap-y-7 sm:gap-x-6 sm:gap-y-9">
            {products.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
