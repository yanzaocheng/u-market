import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { AppError, handleApiError } from "@/lib/errors";
import { parseUsdtToMicro } from "@/lib/usdt";
import { serializeProduct } from "@/lib/serialize";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const product = await prisma.product.findUnique({
      where: { id },
      include: {
        seller: {
          select: { id: true, username: true, avatarUrl: true, bio: true, createdAt: true },
        },
        category: true,
        reviews: {
          orderBy: { createdAt: "desc" },
          include: {
            buyer: { select: { id: true, username: true, avatarUrl: true } },
          },
          take: 20,
        },
        messages: {
          orderBy: { createdAt: "asc" },
          include: {
            sender: { select: { id: true, username: true, avatarUrl: true } },
          },
          take: 50,
        },
      },
    });

    if (!product || product.status === "REMOVED") {
      throw new AppError("商品不存在或已下架", 404, "NOT_FOUND");
    }

    // Increment view count asynchronously (non-blocking)
    prisma.product
      .update({ where: { id }, data: { viewCount: { increment: 1 } } })
      .catch(() => {});

    const [sellerStats, sellerRating] = await Promise.all([
      prisma.product.aggregate({
        where: { sellerId: product.sellerId, status: { not: "REMOVED" } },
        _sum: { salesCount: true },
        _count: { id: true },
      }),
      prisma.review.aggregate({
        where: { sellerId: product.sellerId },
        _avg: { rating: true },
        _count: { id: true },
      }),
    ]);

    return NextResponse.json({
      product: serializeProduct(product),
      sellerSummary: {
        totalSales: sellerStats._sum.salesCount ?? 0,
        activeListings: sellerStats._count.id,
        avgRating: sellerRating._avg.rating
          ? Number(sellerRating._avg.rating.toFixed(1))
          : 5.0,
        reviewCount: sellerRating._count.id,
      },
      reviews: product.reviews.map((r) => ({
        id: r.id,
        rating: r.rating,
        comment: r.comment,
        createdAt: r.createdAt.toISOString(),
        buyer: r.buyer,
      })),
      messages: product.messages.map((m) => ({
        id: m.id,
        content: m.content,
        createdAt: m.createdAt.toISOString(),
        sender: m.sender,
      })),
    });
  } catch (err) {
    return handleApiError(err);
  }
}

const patchProductSchema = z.object({
  title: z.string().trim().min(2).max(100).optional(),
  description: z.string().trim().min(5).max(4000).optional(),
  priceUsdt: z.union([z.string(), z.number()]).optional(),
  stock: z.number().int().min(0).max(99999).optional(),
  status: z.enum(["ACTIVE", "PAUSED"]).optional(),
  appendVirtualStockItems: z.array(z.string().trim().min(1)).optional(),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireAuth();
    const { id } = await context.params;
    const body = await req.json();
    const data = patchProductSchema.parse(body);

    const existing = await prisma.product.findUnique({ where: { id } });
    if (!existing || existing.status === "REMOVED") {
      throw new AppError("商品不存在", 404);
    }
    if (existing.sellerId !== user.id && user.role !== "ADMIN") {
      throw new AppError("仅商品发布者可编辑该商品", 403);
    }

    const updated = await prisma.$transaction(async (tx) => {
      let nextStock = data.stock ?? existing.stock;

      if (
        data.appendVirtualStockItems &&
        data.appendVirtualStockItems.length > 0 &&
        existing.productType === "VIRTUAL" &&
        existing.virtualDeliveryMode === "AUTO_STOCK"
      ) {
        await tx.virtualStockItem.createMany({
          data: data.appendVirtualStockItems.map((content) => ({
            productId: existing.id,
            content,
          })),
        });
        nextStock = await tx.virtualStockItem.count({
          where: { productId: existing.id, isUsed: false },
        });
      }

      const nextStatus =
        data.status ??
        (existing.status === "SOLD_OUT" && nextStock > 0
          ? "ACTIVE"
          : existing.status);

      return tx.product.update({
        where: { id: existing.id },
        data: {
          ...(data.title !== undefined ? { title: data.title } : {}),
          ...(data.description !== undefined ? { description: data.description } : {}),
          ...(data.priceUsdt !== undefined
            ? { priceMicro: parseUsdtToMicro(data.priceUsdt) }
            : {}),
          stock: nextStock,
          status: nextStatus,
        },
        include: {
          seller: { select: { id: true, username: true, avatarUrl: true } },
          category: true,
        },
      });
    });

    return NextResponse.json({ product: serializeProduct(updated) });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireAuth();
    const { id } = await context.params;
    const existing = await prisma.product.findUnique({ where: { id } });
    if (!existing) throw new AppError("商品不存在", 404);
    if (existing.sellerId !== user.id && user.role !== "ADMIN") {
      throw new AppError("无权删除该商品", 403);
    }

    await prisma.product.update({
      where: { id },
      data: { status: "REMOVED" },
    });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
