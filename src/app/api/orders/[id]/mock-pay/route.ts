import { NextResponse } from "next/server";
import crypto from "crypto";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { AppError, handleApiError } from "@/lib/errors";
import { confirmOrderPayment, expireStaleOrders } from "@/lib/escrow";
import { getLivePlatformConfig } from "@/lib/platform-config";
import { serializeOrder } from "@/lib/serialize";

export async function POST(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const liveCfg = await getLivePlatformConfig();
    if (!liveCfg.allowMockPayment) {
      throw new AppError("生产环境已禁用模拟支付功能", 403, "MOCK_DISABLED");
    }

    const user = await requireAuth();
    await expireStaleOrders();

    const { id } = await context.params;
    const order = await prisma.order.findUnique({ where: { id } });
    if (!order) throw new AppError("订单不存在", 404);
    if (order.buyerId !== user.id && user.role !== "ADMIN") {
      throw new AppError("无权操作该订单", 403);
    }

    const randomHex = crypto.randomBytes(24).toString("hex");
    const mockTxHash =
      order.payChain === "TRC20"
        ? `mock_trc20_${randomHex}`
        : `mock_${order.payChain.toLowerCase()}_0x${randomHex}`;

    const confirmed = await confirmOrderPayment(order.id, mockTxHash);
    return NextResponse.json({
      order: serializeOrder(confirmed),
      mockTxHash,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
