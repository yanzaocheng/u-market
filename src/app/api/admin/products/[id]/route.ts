import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { AppError, handleApiError } from "@/lib/errors";
import { parseUsdtToMicro } from "@/lib/usdt";
import { serializeProduct } from "@/lib/serialize";

const schema = z.object({
  status: z.enum(["ACTIVE", "PAUSED", "SOLD_OUT", "REMOVED"]).optional(),
  priceUsdt: z.union([z.string(), z.number()]).optional(),
  stock: z.number().int().min(0).max(99999).optional(),
  categoryId: z.string().min(1).optional(),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdmin();
    const { id } = await context.params;
    const data = schema.parse(await req.json());

    const existing = await prisma.product.findUnique({ where: { id } });
    if (!existing) throw new AppError("商品不存在", 404);

    const updated = await prisma.product.update({
      where: { id },
      data: {
        ...(data.status !== undefined ? { status: data.status } : {}),
        ...(data.priceUsdt !== undefined
          ? { priceMicro: parseUsdtToMicro(data.priceUsdt) }
          : {}),
        ...(data.stock !== undefined ? { stock: data.stock } : {}),
        ...(data.categoryId !== undefined ? { categoryId: data.categoryId } : {}),
      },
      include: {
        seller: { select: { id: true, username: true, avatarUrl: true } },
        category: true,
      },
    });

    return NextResponse.json({ product: serializeProduct(updated) });
  } catch (err) {
    return handleApiError(err);
  }
}
