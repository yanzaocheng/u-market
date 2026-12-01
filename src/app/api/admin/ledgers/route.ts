import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { handleApiError } from "@/lib/errors";
import { formatUsdt } from "@/lib/usdt";
import type { Prisma } from "@prisma/client";

export async function GET(req: Request) {
  try {
    await requireAdmin();
    const { searchParams } = new URL(req.url);
    const type = searchParams.get("type")?.trim() || "ALL";
    const q = searchParams.get("q")?.trim() || "";

    const where: Prisma.WalletLedgerWhereInput = {};
    if (type && type !== "ALL") {
      where.type = type;
    }
    if (q) {
      where.OR = [
        { note: { contains: q } },
        { user: { username: { contains: q } } },
        { user: { email: { contains: q } } },
      ];
    }

    const ledgers = await prisma.walletLedger.findMany({
      where,
      orderBy: { createdAt: "desc" },
      include: {
        user: { select: { id: true, username: true, email: true } },
      },
      take: 100,
    });

    return NextResponse.json({
      ledgers: ledgers.map((l) => ({
        id: l.id,
        type: l.type,
        user: l.user,
        amountUsdt: formatUsdt(l.amountMicro),
        frozenDeltaUsdt: formatUsdt(l.frozenDeltaMicro),
        balanceAfterUsdt: formatUsdt(l.balanceAfterMicro),
        frozenAfterUsdt: formatUsdt(l.frozenAfterMicro),
        note: l.note,
        createdAt: l.createdAt.toISOString(),
      })),
    });
  } catch (err) {
    return handleApiError(err);
  }
}
