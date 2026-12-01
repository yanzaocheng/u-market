"use client";

import React from "react";
import Link from "next/link";
import { useI18n } from "@/components/providers/I18nProvider";
import { ConditionText } from "@/components/ui/Badges";

export interface ProductCardItem {
  id: string;
  title: string;
  images: string[];
  productType: "PHYSICAL" | "VIRTUAL";
  virtualDeliveryMode: "AUTO_STOCK" | "MANUAL" | null;
  priceUsdt: string;
  stock: number;
  condition: string;
  salesCount: number;
  seller?: {
    id: string;
    username: string;
    avatarUrl: string | null;
  };
  category?: {
    id: string;
    slug: string;
    name: string;
  };
}

export function ProductCard({ product }: { product: ProductCardItem }) {
  const { dict, localizeProduct } = useI18n();
  const cover = product.images[0] || "/icon.svg";
  const isInstantVirtual =
    product.productType === "VIRTUAL" &&
    product.virtualDeliveryMode === "AUTO_STOCK";
  const { title } = localizeProduct(product.title);

  return (
    <Link
      href={`/products/${product.id}`}
      className="group flex flex-col animate-fade-up"
    >
      {/* Gallery-Clean Borderless Image Tile */}
      <div className="relative aspect-square rounded-xl bg-zinc-100 overflow-hidden border border-zinc-200/70">
        <img
          src={cover}
          alt={title}
          className="w-full h-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03]"
          loading="lazy"
        />

        {isInstantVirtual && (
          <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-md bg-orange-50/95 backdrop-blur-xs border border-orange-200 text-[10px] font-semibold text-orange-800">
            {dict.store.cardAutoKey}
          </span>
        )}
        {product.stock <= 2 && product.stock > 0 && (
          <span className="absolute bottom-2 right-2 px-2 py-0.5 rounded-md bg-zinc-900/85 text-white font-mono-num text-[10px] font-medium">
            {dict.store.cardLeftPrefix} {product.stock}
          </span>
        )}
      </div>

      {/* Clean Typographic Metadata */}
      <div className="pt-2.5 flex flex-col gap-1">
        <div className="flex items-center justify-between gap-2 text-[11px] text-zinc-500">
          <span className="truncate">
            {product.productType === "VIRTUAL" ? (
              dict.store.cardVirtualLabel
            ) : (
              <ConditionText condition={product.condition} />
            )}
            {" · "}
            {product.seller?.username || dict.common.sellerFallback}
          </span>
          {product.salesCount > 0 && (
            <span className="shrink-0 font-mono-num text-zinc-400">
              {product.salesCount} {dict.store.cardSoldSuffix}
            </span>
          )}
        </div>

        <h3 className="text-[13px] sm:text-sm font-medium text-zinc-900 line-clamp-2 leading-snug group-hover:text-orange-700 transition-colors min-h-[2.35rem]">
          {title}
        </h3>

        <div className="mt-0.5 flex items-baseline gap-1">
          <span className="font-mono-num text-[15px] sm:text-[17px] font-bold text-orange-600 tracking-tight">
            {product.priceUsdt}
          </span>
          <span className="font-mono-num text-[11px] font-medium text-zinc-500">
            USDT
          </span>
        </div>
      </div>
    </Link>
  );
}
