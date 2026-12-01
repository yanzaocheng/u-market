import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import { handleApiError } from "@/lib/errors";
import { switchOrderPayChain } from "@/lib/escrow";
import { serializeOrder } from "@/lib/serialize";
import type { UsdtChainKey } from "@/lib/payments/chains";

const schema = z.object({
  chain: z.enum(["TRC20", "BSC", "POLYGON", "ETH"]),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireAuth();
    const { id } = await context.params;
    const { chain } = schema.parse(await req.json());

    const updated = await switchOrderPayChain(id, user.id, chain as UsdtChainKey);
    return NextResponse.json({ order: serializeOrder(updated) });
  } catch (err) {
    return handleApiError(err);
  }
}
