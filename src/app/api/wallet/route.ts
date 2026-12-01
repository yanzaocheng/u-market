import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { handleApiError } from "@/lib/errors";
import { formatUsdt } from "@/lib/usdt";
import { CHAIN_CONFIGS, SUPPORTED_CHAINS } from "@/lib/payments/chains";

export async function GET() {
  try {
    const user = await requireAuth();

    const [freshUser, ledgers, withdrawals, salesAgg] = await Promise.all([
      prisma.user.findUniqueOrThrow({ where: { id: user.id } }),
      prisma.walletLedger.findMany({
        where: { userId: user.id },
        orderBy: { createdAt: "desc" },
        take: 50,
      }),
      prisma.withdrawalRequest.findMany({
        where: { userId: user.id },
        orderBy: { createdAt: "desc" },
        take: 30,
      }),
      prisma.order.aggregate({
        where: { sellerId: user.id, status: "COMPLETED" },
        _sum: { sellerNetMicro: true },
        _count: { id: true },
      }),
    ]);

    return NextResponse.json({
      wallet: {
        balanceMicro: freshUser.balanceMicro.toString(),
        balanceUsdt: formatUsdt(freshUser.balanceMicro),
        frozenMicro: freshUser.frozenMicro.toString(),
        frozenUsdt: formatUsdt(freshUser.frozenMicro),
        totalEarnedUsdt: formatUsdt(salesAgg._sum.sellerNetMicro ?? 0n),
        completedSalesCount: salesAgg._count.id,
        defaultWalletAddress: freshUser.walletAddress,
      },
      chains: SUPPORTED_CHAINS.map((k) => {
        const c = CHAIN_CONFIGS[k];
        return {
          key: c.key,
          name: c.name,
          shortName: c.shortName,
          networkLabel: c.networkLabel,
          family: c.family,
          withdrawFeeUsdt: formatUsdt(c.withdrawFeeMicro),
          minWithdrawUsdt: formatUsdt(c.minWithdrawMicro),
          estimatedArrival: c.estimatedArrival,
        };
      }),
      ledgers: ledgers.map((l) => ({
        id: l.id,
        type: l.type,
        amountMicro: l.amountMicro.toString(),
        amountUsdt: formatUsdt(l.amountMicro),
        frozenDeltaUsdt: formatUsdt(l.frozenDeltaMicro),
        balanceAfterUsdt: formatUsdt(l.balanceAfterMicro),
        frozenAfterUsdt: formatUsdt(l.frozenAfterMicro),
        note: l.note,
        createdAt: l.createdAt.toISOString(),
      })),
      withdrawals: withdrawals.map((w) => ({
        id: w.id,
        chain: w.chain,
        toAddress: w.toAddress,
        amountUsdt: formatUsdt(w.amountMicro),
        networkFeeUsdt: formatUsdt(w.networkFeeMicro),
        netAmountUsdt: formatUsdt(w.netAmountMicro),
        status: w.status,
        payoutTxHash: w.payoutTxHash,
        adminNote: w.adminNote,
        createdAt: w.createdAt.toISOString(),
        reviewedAt: w.reviewedAt?.toISOString() ?? null,
      })),
    });
  } catch (err) {
    return handleApiError(err);
  }
}
