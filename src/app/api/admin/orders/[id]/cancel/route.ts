import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { AppError, handleApiError } from "@/lib/errors";
import { cancelUnpaidOrder } from "@/lib/escrow";
import { serializeOrder } from "@/lib/serialize";

export async function POST(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdmin();
    const { id } = await context.params;
    const order = await prisma.order.findUnique({ where: { id } });
    if (!order) throw new AppError("订单不存在", 404);

    const updated = await cancelUnpaidOrder(order.id, order.buyerId);
    return NextResponse.json({ order: serializeOrder(updated) });
  } catch (err) {
    return handleApiError(err);
  }
}
