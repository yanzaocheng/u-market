import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUser, requireMarketplaceUser } from "@/lib/auth";
import { AppError, handleApiError } from "@/lib/errors";
import { parseUsdtToMicro } from "@/lib/usdt";
import { serializeProduct } from "@/lib/serialize";
import type { Prisma } from "@prisma/client";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const q = searchParams.get("q")?.trim() || "";
    const category = searchParams.get("category")?.trim() || "";
    const type = searchParams.get("type")?.trim() || ""; // PHYSICAL | VIRTUAL
    const sort = searchParams.get("sort")?.trim() || "latest"; // latest | price_asc | price_desc | sales
    const sellerId = searchParams.get("sellerId")?.trim() || "";
    const mine = searchParams.get("mine") === "true";

    const where: Prisma.ProductWhereInput = {};

    if (mine) {
      const user = await getCurrentUser();
      if (!user) {
        return NextResponse.json({ products: [] });
      }
      where.sellerId = user.id;
      where.status = { not: "REMOVED" };
    } else {
      where.status = "ACTIVE";
      if (sellerId) where.sellerId = sellerId;
    }

    if (category && category !== "all") {
      where.category = { slug: category };
    }

    if (type === "PHYSICAL" || type === "VIRTUAL") {
      where.productType = type;
    }

    if (q) {
      where.OR = [
        { title: { contains: q } },
        { description: { contains: q } },
      ];
    }

    let orderBy: Prisma.ProductOrderByWithRelationInput = { createdAt: "desc" };
    if (sort === "price_asc") orderBy = { priceMicro: "asc" };
    else if (sort === "price_desc") orderBy = { priceMicro: "desc" };
    else if (sort === "sales") orderBy = { salesCount: "desc" };

    const products = await prisma.product.findMany({
      where,
      orderBy,
      include: {
        seller: { select: { id: true, username: true, avatarUrl: true } },
        category: true,
        ...(mine
          ? {
              _count: {
                select: {
                  virtualStocks: { where: { isUsed: false } },
                },
              },
            }
          : {}),
      },
      take: 60,
    });

    return NextResponse.json({
      products: products.map((p) => ({
        ...serializeProduct(p),
        unusedVirtualStockCount:
          "_count" in p && p._count ? p._count.virtualStocks : undefined,
      })),
    });
  } catch (err) {
    return handleApiError(err);
  }
}

const createProductSchema = z.object({
  title: z.string().trim().min(2, "商品标题至少 2 个字").max(100, "标题最多 100 字"),
  description: z.string().trim().min(5, "请填写至少 5 个字的商品描述").max(4000),
  categoryId: z.string().min(1, "请选择商品分类"),
  productType: z.enum(["PHYSICAL", "VIRTUAL"]),
  virtualDeliveryMode: z.enum(["AUTO_STOCK", "MANUAL"]).optional().nullable(),
  priceUsdt: z.union([z.string(), z.number()]),
  stock: z.number().int().min(1).max(99999).optional(),
  condition: z.enum(["NEW", "LIKE_NEW", "GOOD", "DIGITAL"]).optional(),
  images: z.array(z.string().min(1)).min(1, "请至少上传一张商品图片").max(8),
  virtualStockItems: z.array(z.string().trim().min(1)).optional(),
});

export async function POST(req: Request) {
  try {
    const user = await requireMarketplaceUser();
    const body = await req.json();
    const data = createProductSchema.parse(body);

    const priceMicro = parseUsdtToMicro(data.priceUsdt);
    if (priceMicro < 100_000n) {
      throw new AppError("商品售价最低为 0.10 USDT", 400);
    }

    const cat = await prisma.category.findUnique({ where: { id: data.categoryId } });
    if (!cat) {
      throw new AppError("所选分类不存在", 400);
    }

    let finalStock = data.stock ?? 1;
    let deliveryMode: string | null = null;
    const stockLines = (data.virtualStockItems ?? [])
      .map((s) => s.trim())
      .filter(Boolean);

    if (data.productType === "VIRTUAL") {
      deliveryMode = data.virtualDeliveryMode || "MANUAL";
      if (deliveryMode === "AUTO_STOCK") {
        if (stockLines.length === 0) {
          throw new AppError("自动发卡密模式请至少录入 1 条卡密/交付内容（每行 1 件）", 400);
        }
        finalStock = stockLines.length;
      }
    }

    const product = await prisma.product.create({
      data: {
        sellerId: user.id,
        categoryId: data.categoryId,
        title: data.title,
        description: data.description,
        imagesJson: JSON.stringify(data.images),
        productType: data.productType,
        virtualDeliveryMode: deliveryMode,
        priceMicro,
        stock: finalStock,
        condition:
          data.productType === "VIRTUAL" ? "DIGITAL" : data.condition || "NEW",
        status: "ACTIVE",
        ...(deliveryMode === "AUTO_STOCK" && stockLines.length > 0
          ? {
              virtualStocks: {
                create: stockLines.map((content) => ({ content })),
              },
            }
          : {}),
      },
      include: {
        seller: { select: { id: true, username: true, avatarUrl: true } },
        category: true,
      },
    });

    return NextResponse.json(
      { product: serializeProduct(product) },
      { status: 201 }
    );
  } catch (err) {
    return handleApiError(err);
  }
}
