import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { handleApiError } from "@/lib/errors";
import { reviewWithdrawalRequest } from "@/lib/escrow";

const schema = z.object({
  action: z.enum(["PAID", "REJECTED"]),
  payoutTxHash: z.string().trim().optional(),
  adminNote: z.string().trim().max(300).optional(),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdmin();
    const { id } = await context.params;
    const body = schema.parse(await req.json());

    const updated = await reviewWithdrawalRequest({
      withdrawalId: id,
      action: body.action,
      payoutTxHash: body.payoutTxHash,
      adminNote: body.adminNote,
    });

    return NextResponse.json({
      withdrawal: {
        id: updated.id,
        status: updated.status,
        payoutTxHash: updated.payoutTxHash,
        adminNote: updated.adminNote,
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
