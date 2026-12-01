import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { handleApiError } from "@/lib/errors";
import { serializeProduct } from "@/lib/serialize";
import type { Prisma } from "@prisma/client";

export async function GET(req: Request) {
  try {
    await requireAdmin();
    const { searchParams } = new URL(req.url);
    const q = searchParams.get("q")?.trim() || "";
    const status = searchParams.get("status")?.trim() || "ALL";
    const type = searchParams.get("type")?.trim() || "ALL";

    const where: Prisma.ProductWhereInput = {};
    if (["ACTIVE", "PAUSED", "SOLD_OUT", "REMOVED"].includes(status)) {
      where.status = status;
    }
    if (type === "PHYSICAL" || type === "VIRTUAL") {
      where.productType = type;
    }
    if (q) {
      where.OR = [
        { title: { contains: q } },
        { seller: { username: { contains: q } } },
        { seller: { email: { contains: q } } },
      ];
    }

    const products = await prisma.product.findMany({
      where,
      orderBy: { createdAt: "desc" },
      include: {
        seller: { select: { id: true, username: true, avatarUrl: true } },
        category: true,
        _count: {
          select: {
            virtualStocks: { where: { isUsed: false } },
          },
        },
      },
      take: 100,
    });

    return NextResponse.json({
      products: products.map((p) => ({
        ...serializeProduct(p),
        unusedVirtualStockCount: p._count.virtualStocks,
      })),
    });
  } catch (err) {
    return handleApiError(err);
  }
}
