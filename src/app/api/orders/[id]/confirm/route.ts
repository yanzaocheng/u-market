import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { handleApiError } from "@/lib/errors";
import { confirmReceiptAndSettle } from "@/lib/escrow";
import { serializeOrder } from "@/lib/serialize";

export async function POST(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireAuth();
    const { id } = await context.params;
    const updated = await confirmReceiptAndSettle(id, user.id);
    return NextResponse.json({ order: serializeOrder(updated) });
  } catch (err) {
    return handleApiError(err);
  }
}
