import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { AppError, handleApiError } from "@/lib/errors";

const schema = z.object({
  rating: z.number().int().min(1).max(5),
  comment: z.string().trim().min(2, "请填写至少 2 个字的评价内容").max(500),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireAuth();
    const { id } = await context.params;
    const { rating, comment } = schema.parse(await req.json());

    const order = await prisma.order.findUnique({
      where: { id },
      include: { items: true, review: true },
    });
    if (!order) throw new AppError("订单不存在", 404);
    if (order.buyerId !== user.id) throw new AppError("仅买家可评价该订单", 403);
    if (order.status !== "COMPLETED") {
      throw new AppError("仅确认收货完成后的订单可以评价", 400);
    }
    if (order.review) {
      throw new AppError("该订单已评价过", 409);
    }

    const firstProductId = order.items[0]?.productId;
    if (!firstProductId) {
      throw new AppError("订单商品信息缺失", 400);
    }

    const review = await prisma.review.create({
      data: {
        orderId: order.id,
        productId: firstProductId,
        buyerId: user.id,
        sellerId: order.sellerId,
        rating,
        comment,
      },
    });

    return NextResponse.json({ review }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
