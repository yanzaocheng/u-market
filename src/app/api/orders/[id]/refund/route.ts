import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import { handleApiError } from "@/lib/errors";
import { requestOrderRefund } from "@/lib/escrow";
import { serializeOrder } from "@/lib/serialize";

const schema = z.object({
  reason: z.string().trim().min(4, "请填写至少 4 个字的退款说明").max(500),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireAuth();
    const { id } = await context.params;
    const { reason } = schema.parse(await req.json());
    const updated = await requestOrderRefund(id, user.id, reason);
    return NextResponse.json({ order: serializeOrder(updated) });
  } catch (err) {
    return handleApiError(err);
  }
}
