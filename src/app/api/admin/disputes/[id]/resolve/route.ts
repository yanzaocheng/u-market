import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { handleApiError } from "@/lib/errors";
import { resolveOrderRefund } from "@/lib/escrow";
import { serializeOrder } from "@/lib/serialize";

const schema = z.object({
  approve: z.boolean(),
  adminNote: z.string().trim().max(300).default(""),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdmin();
    const { id } = await context.params;
    const { approve, adminNote } = schema.parse(await req.json());

    const updated = await resolveOrderRefund(id, approve, adminNote);
    return NextResponse.json({ order: serializeOrder(updated) });
  } catch (err) {
    return handleApiError(err);
  }
}
