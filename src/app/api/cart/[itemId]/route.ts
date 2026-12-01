import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { AppError, handleApiError } from "@/lib/errors";

const patchCartSchema = z.object({
  quantity: z.number().int().min(1).max(99),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ itemId: string }> }
) {
  try {
    const user = await requireAuth();
    const { itemId } = await context.params;
    const { quantity } = patchCartSchema.parse(await req.json());

    const item = await prisma.cartItem.findUnique({
      where: { id: itemId },
      include: { product: true },
    });
    if (!item || item.userId !== user.id) {
      throw new AppError("购物车记录不存在", 404);
    }
    if (quantity > item.product.stock) {
      throw new AppError(`库存不足，最多 ${item.product.stock} 件`, 400);
    }

    const updated = await prisma.cartItem.update({
      where: { id: itemId },
      data: { quantity },
    });

    return NextResponse.json({ item: updated });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ itemId: string }> }
) {
  try {
    const user = await requireAuth();
    const { itemId } = await context.params;
    const item = await prisma.cartItem.findUnique({ where: { id: itemId } });
    if (!item || item.userId !== user.id) {
      throw new AppError("购物车记录不存在", 404);
    }

    await prisma.cartItem.delete({ where: { id: itemId } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
