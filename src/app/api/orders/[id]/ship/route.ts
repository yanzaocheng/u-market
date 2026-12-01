import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import { handleApiError } from "@/lib/errors";
import { shipEscrowOrder } from "@/lib/escrow";
import { serializeOrder } from "@/lib/serialize";

const schema = z.object({
  trackingCarrier: z.string().max(60).optional(),
  trackingNumber: z.string().max(80).optional(),
  virtualDeliveryContent: z.string().max(2000).optional(),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireAuth();
    const { id } = await context.params;
    const body = schema.parse(await req.json());
    const updated = await shipEscrowOrder(id, user.id, body);
    return NextResponse.json({ order: serializeOrder(updated) });
  } catch (err) {
    return handleApiError(err);
  }
}
