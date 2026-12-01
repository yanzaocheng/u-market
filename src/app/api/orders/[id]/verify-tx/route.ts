import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { AppError, handleApiError } from "@/lib/errors";
import { confirmOrderPayment, expireStaleOrders } from "@/lib/escrow";
import { verifyOnChainUsdtTx } from "@/lib/payments/verifiers";
import type { UsdtChainKey } from "@/lib/payments/chains";
import { serializeOrder } from "@/lib/serialize";

const schema = z.object({
  txHash: z.string().trim().min(10, "请输入完整的链上交易哈希 (TxHash)"),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireAuth();
    await expireStaleOrders();

    const { id } = await context.params;
    const { txHash } = schema.parse(await req.json());

    const order = await prisma.order.findUnique({ where: { id } });
    if (!order) throw new AppError("订单不存在", 404);
    if (order.buyerId !== user.id && user.role !== "ADMIN") {
      throw new AppError("无权核验该订单", 403);
    }
    if (order.status !== "PENDING_PAYMENT") {
      throw new AppError("订单已完成支付或已关闭", 400);
    }

    const verification = await verifyOnChainUsdtTx({
      chain: order.payChain as UsdtChainKey,
      txHash,
      expectedToAddress: order.payToAddress,
      expectedAmountMicro: order.payAmountMicro,
    });

    if (!verification.verified) {
      throw new AppError(
        verification.reason || "链上未核验到符合金额的 USDT 转账",
        400,
        "ONCHAIN_VERIFY_FAILED"
      );
    }

    const confirmed = await confirmOrderPayment(order.id, txHash);
    return NextResponse.json({
      order: serializeOrder(confirmed),
      verification: {
        fromAddress: verification.fromAddress,
        confirmations: verification.confirmations,
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
