import type { Prisma } from "@prisma/client";
import type { UsdtChainKey } from "./chains";

/**
 * Allocate a unique micro-USDT payment offset (+0.0001 to +0.0999 USDT)
 * among active unpaid orders on the same (chain, payToAddress), preventing
 * payment attribution collisions when multiple buyers pay simultaneously.
 */
export async function allocateUniquePayAmount(
  tx: Prisma.TransactionClient,
  chain: UsdtChainKey,
  payToAddress: string,
  subtotalMicro: bigint
): Promise<bigint> {
  const now = new Date();
  const activeOrders = await tx.order.findMany({
    where: {
      status: "PENDING_PAYMENT",
      payChain: chain,
      payToAddress,
      payExpiresAt: { gt: now },
    },
    select: { payAmountMicro: true },
  });

  const used = new Set(activeOrders.map((o) => o.payAmountMicro.toString()));

  // First try random offsets in [1..999] * 100 micro-USDT (0.0001 ~ 0.0999 USDT)
  for (let attempt = 0; attempt < 60; attempt++) {
    const step = BigInt(Math.floor(Math.random() * 999) + 1);
    const candidate = subtotalMicro + step * 100n;
    if (!used.has(candidate.toString())) {
      return candidate;
    }
  }

  // Fallback deterministic scan
  for (let step = 1n; step <= 999n; step++) {
    const candidate = subtotalMicro + step * 100n;
    if (!used.has(candidate.toString())) {
      return candidate;
    }
  }

  throw new Error("当前该链支付通道拥挤，请稍后重试或切换其他公链");
}
