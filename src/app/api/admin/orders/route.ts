import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { handleApiError } from "@/lib/errors";
import { expireStaleOrders } from "@/lib/escrow";
import { serializeOrder } from "@/lib/serialize";
import type { Prisma } from "@prisma/client";

export async function GET(req: Request) {
  try {
    await requireAdmin();
    await expireStaleOrders();

    const { searchParams } = new URL(req.url);
    const q = searchParams.get("q")?.trim() || "";
    const status = searchParams.get("status")?.trim() || "ALL";

    const where: Prisma.OrderWhereInput = {};
    if (status && status !== "ALL") {
      where.status = status;
    }
    if (q) {
      where.OR = [
        { orderNo: { contains: q } },
        { txHash: { contains: q } },
        { buyer: { username: { contains: q } } },
        { seller: { username: { contains: q } } },
      ];
    }

    const orders = await prisma.order.findMany({
      where,
      orderBy: { createdAt: "desc" },
      include: {
        buyer: { select: { id: true, username: true, email: true } },
        seller: { select: { id: true, username: true, email: true } },
        items: true,
      },
      take: 100,
    });

    return NextResponse.json({
      orders: orders.map((o) => serializeOrder(o)),
    });
  } catch (err) {
    return handleApiError(err);
  }
}
