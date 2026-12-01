import React, { Suspense } from "react";
import { prisma } from "@/lib/prisma";
import { serializeProduct } from "@/lib/serialize";
import { MarketplaceClient } from "@/components/store/MarketplaceClient";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [categories, products] = await Promise.all([
    prisma.category.findMany({ orderBy: { sortOrder: "asc" } }),
    prisma.product.findMany({
      where: { status: "ACTIVE" },
      orderBy: { createdAt: "desc" },
      include: {
        seller: { select: { id: true, username: true, avatarUrl: true } },
        category: true,
      },
      take: 40,
    }),
  ]);

  const serializedProducts = products.map((p) => serializeProduct(p));

  return (
    <Suspense fallback={<div className="max-w-7xl mx-auto p-6 text-sm text-slate-500">加载商城中...</div>}>
      <MarketplaceClient
        initialCategories={categories}
        initialProducts={serializedProducts}
      />
    </Suspense>
  );
}
