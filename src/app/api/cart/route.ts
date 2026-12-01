import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAuth, requireMarketplaceUser } from "@/lib/auth";
import { AppError, handleApiError } from "@/lib/errors";
import { formatUsdt } from "@/lib/usdt";
import { parseImages } from "@/lib/serialize";

export async function GET() {
  try {
    const user = await requireAuth();
    const items = await prisma.cartItem.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      include: {
        product: {
          include: {
            seller: { select: { id: true, username: true, avatarUrl: true } },
          },
        },
      },
    });

    // Group by seller + productType so each group maps cleanly to 1 escrow order
    const groupsMap = new Map<
      string,
      {
        groupKey: string;
        seller: { id: string; username: string; avatarUrl: string | null };
        productType: "PHYSICAL" | "VIRTUAL";
        subtotalMicro: bigint;
        items: Array<{
          id: string;
          productId: string;
          quantity: number;
          title: string;
          image: string;
          priceMicro: string;
          priceUsdt: string;
          stock: number;
          status: string;
          productType: "PHYSICAL" | "VIRTUAL";
          virtualDeliveryMode: string | null;
        }>;
      }
    >();

    for (const item of items) {
      if (item.product.status === "REMOVED") continue;
      const key = `${item.product.sellerId}_${item.product.productType}`;
      if (!groupsMap.has(key)) {
        groupsMap.set(key, {
          groupKey: key,
          seller: item.product.seller,
          productType: item.product.productType as "PHYSICAL" | "VIRTUAL",
          subtotalMicro: 0n,
          items: [],
        });
      }
      const grp = groupsMap.get(key)!;
      grp.subtotalMicro += item.product.priceMicro * BigInt(item.quantity);
      grp.items.push({
        id: item.id,
        productId: item.productId,
        quantity: item.quantity,
        title: item.product.title,
        image: parseImages(item.product.imagesJson)[0],
        priceMicro: item.product.priceMicro.toString(),
        priceUsdt: formatUsdt(item.product.priceMicro),
        stock: item.product.stock,
        status: item.product.status,
        productType: item.product.productType as "PHYSICAL" | "VIRTUAL",
        virtualDeliveryMode: item.product.virtualDeliveryMode,
      });
    }

    const groups = Array.from(groupsMap.values()).map((g) => ({
      groupKey: g.groupKey,
      seller: g.seller,
      productType: g.productType,
      subtotalMicro: g.subtotalMicro.toString(),
      subtotalUsdt: formatUsdt(g.subtotalMicro),
      items: g.items,
    }));

    return NextResponse.json({ groups });
  } catch (err) {
    return handleApiError(err);
  }
}

const addCartSchema = z.object({
  productId: z.string().min(1),
  quantity: z.number().int().min(1).max(99).default(1),
});

export async function POST(req: Request) {
  try {
    const user = await requireMarketplaceUser();
    const body = await req.json();
    const { productId, quantity } = addCartSchema.parse(body);

    const product = await prisma.product.findUnique({ where: { id: productId } });
    if (!product || product.status !== "ACTIVE") {
      throw new AppError("商品不可购买或已下架", 400);
    }
    if (product.sellerId === user.id) {
      throw new AppError("不能将自己发布的商品加入购物车", 400);
    }

    const existing = await prisma.cartItem.findUnique({
      where: { userId_productId: { userId: user.id, productId } },
    });

    const nextQty = (existing?.quantity ?? 0) + quantity;
    if (nextQty > product.stock) {
      throw new AppError(`库存不足，当前最多可购 ${product.stock} 件`, 400);
    }

    const item = await prisma.cartItem.upsert({
      where: { userId_productId: { userId: user.id, productId } },
      create: { userId: user.id, productId, quantity },
      update: { quantity: nextQty },
    });

    const total = await prisma.cartItem.aggregate({
      where: { userId: user.id },
      _sum: { quantity: true },
    });

    return NextResponse.json(
      { item, cartCount: total._sum.quantity ?? 0 },
      { status: 201 }
    );
  } catch (err) {
    return handleApiError(err);
  }
}
