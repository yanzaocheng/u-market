import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAuth, requireMarketplaceUser } from "@/lib/auth";
import { handleApiError } from "@/lib/errors";
import { createEscrowOrder, expireStaleOrders } from "@/lib/escrow";
import { serializeOrder } from "@/lib/serialize";
import { SUPPORTED_CHAINS } from "@/lib/payments/chains";

export async function GET(req: Request) {
  try {
    const user = await requireAuth();
    await expireStaleOrders();

    const { searchParams } = new URL(req.url);
    const role = searchParams.get("role") === "seller" ? "seller" : "buyer";
    const status = searchParams.get("status")?.trim() || "";

    const orders = await prisma.order.findMany({
      where: {
        ...(role === "seller" ? { sellerId: user.id } : { buyerId: user.id }),
        ...(status && status !== "ALL" ? { status } : {}),
      },
      orderBy: { createdAt: "desc" },
      include: {
        items: true,
        buyer: { select: { id: true, username: true } },
        seller: { select: { id: true, username: true } },
        review: true,
      },
      take: 60,
    });

    return NextResponse.json({
      orders: orders.map((o) => serializeOrder(o)),
    });
  } catch (err) {
    return handleApiError(err);
  }
}

const createOrderSchema = z.object({
  items: z
    .array(
      z.object({
        productId: z.string().min(1),
        quantity: z.number().int().min(1).max(99),
      })
    )
    .min(1),
  payChain: z.enum(SUPPORTED_CHAINS as [string, ...string[]]) as z.ZodType<
    "TRC20" | "BSC" | "POLYGON" | "ETH"
  >,
  shippingAddressId: z.string().optional(),
  shippingSnapshot: z
    .object({
      recipientName: z.string().trim().min(1),
      phone: z.string().trim().min(5),
      region: z.string().trim().min(2),
      detailAddress: z.string().trim().min(3),
    })
    .optional(),
  buyerNote: z.string().max(300).optional(),
  clearCartItemIds: z.array(z.string()).optional(),
});

export async function POST(req: Request) {
  try {
    const user = await requireMarketplaceUser();
    const data = createOrderSchema.parse(await req.json());

    const order = await createEscrowOrder({
      buyerId: user.id,
      items: data.items,
      payChain: data.payChain,
      shippingAddressId: data.shippingAddressId,
      shippingSnapshot: data.shippingSnapshot,
      buyerNote: data.buyerNote,
      clearCartItemIds: data.clearCartItemIds,
    });

    return NextResponse.json({ order: serializeOrder(order) }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
