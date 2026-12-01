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
    const q = searchParams.get("q")?.trim() || "";
    const role = searchParams.get("role")?.trim() || "ALL";
    const status = searchParams.get("status")?.trim() || "ALL"; // ALL | ACTIVE | BANNED

    const where: Prisma.UserWhereInput = {};
    if (role === "USER" || role === "ADMIN") {
      where.role = role;
    }
    if (status === "ACTIVE") where.isBanned = false;
    else if (status === "BANNED") where.isBanned = true;

    if (q) {
      where.OR = [
        { username: { contains: q } },
        { email: { contains: q } },
        { walletAddress: { contains: q } },
      ];
    }

    const users = await prisma.user.findMany({
      where,
      orderBy: { createdAt: "desc" },
      include: {
        _count: {
          select: {
            products: { where: { status: { not: "REMOVED" } } },
            buyerOrders: true,
            sellerOrders: true,
          },
        },
      },
      take: 100,
    });

    return NextResponse.json({
      users: users.map((u) => ({
        id: u.id,
        email: u.email,
        username: u.username,
        role: u.role,
        isBanned: u.isBanned,
        walletAddress: u.walletAddress,
        balanceMicro: u.balanceMicro.toString(),
        balanceUsdt: formatUsdt(u.balanceMicro),
        frozenMicro: u.frozenMicro.toString(),
        frozenUsdt: formatUsdt(u.frozenMicro),
        productCount: u._count.products,
        buyerOrderCount: u._count.buyerOrders,
        sellerOrderCount: u._count.sellerOrders,
        createdAt: u.createdAt.toISOString(),
      })),
    });
  } catch (err) {
    return handleApiError(err);
  }
}
