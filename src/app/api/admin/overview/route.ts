import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { handleApiError } from "@/lib/errors";
import { formatUsdt } from "@/lib/usdt";
import { serializeOrder } from "@/lib/serialize";
import { getLivePlatformConfig } from "@/lib/platform-config";

export async function GET() {
  try {
    await requireAdmin();

    const [
      userCount,
      bannedUserCount,
      activeProductCount,
      totalProductCount,
      categoryCount,
      gmvAgg,
      escrowAgg,
      withdrawals,
      disputes,
      recentOrders,
      liveCfg,
    ] = await Promise.all([
      prisma.user.count(),
      prisma.user.count({ where: { isBanned: true } }),
      prisma.product.count({ where: { status: "ACTIVE" } }),
      prisma.product.count({ where: { status: { not: "REMOVED" } } }),
      prisma.category.count(),
      prisma.order.aggregate({
        where: { status: { in: ["PAID", "SHIPPED", "COMPLETED"] } },
        _sum: { subtotalMicro: true, platformFeeMicro: true },
        _count: { id: true },
      }),
      prisma.order.aggregate({
        where: { status: { in: ["PAID", "SHIPPED", "REFUND_REQUESTED"] } },
        _sum: { subtotalMicro: true },
        _count: { id: true },
      }),
      prisma.withdrawalRequest.findMany({
        orderBy: [{ status: "asc" }, { createdAt: "desc" }],
        include: {
          user: { select: { id: true, username: true, email: true } },
        },
        take: 50,
      }),
      prisma.order.findMany({
        where: { status: "REFUND_REQUESTED" },
        orderBy: { refundRequestedAt: "asc" },
        include: {
          buyer: { select: { id: true, username: true, email: true } },
          seller: { select: { id: true, username: true, email: true } },
          items: true,
        },
      }),
      prisma.order.findMany({
        orderBy: { createdAt: "desc" },
        include: {
          buyer: { select: { id: true, username: true } },
          seller: { select: { id: true, username: true } },
          items: true,
        },
        take: 15,
      }),
      getLivePlatformConfig(),
    ]);

    return NextResponse.json({
      stats: {
        userCount,
        bannedUserCount,
        activeProductCount,
        totalProductCount,
        categoryCount,
        paidOrdersCount: gmvAgg._count.id,
        totalGmvUsdt: formatUsdt(gmvAgg._sum.subtotalMicro ?? 0n),
        totalFeesUsdt: formatUsdt(gmvAgg._sum.platformFeeMicro ?? 0n),
        escrowHoldingUsdt: formatUsdt(escrowAgg._sum.subtotalMicro ?? 0n),
        escrowHoldingCount: escrowAgg._count.id,
        pendingWithdrawalsCount: withdrawals.filter((w) => w.status === "PENDING").length,
        openDisputesCount: disputes.length,
        platformFeePercent: (liveCfg.platformFeeBps / 100).toFixed(2),
      },
      withdrawals: withdrawals.map((w) => ({
        id: w.id,
        user: w.user,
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
      disputes: disputes.map((d) => serializeOrder(d)),
      recentOrders: recentOrders.map((o) => serializeOrder(o)),
    });
  } catch (err) {
    return handleApiError(err);
  }
}
