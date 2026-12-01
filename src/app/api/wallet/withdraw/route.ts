import { NextResponse } from "next/server";
import { z } from "zod";
import { requireMarketplaceUser } from "@/lib/auth";
import { handleApiError } from "@/lib/errors";
import { createWithdrawalRequest } from "@/lib/escrow";
import { parseUsdtToMicro, formatUsdt } from "@/lib/usdt";
import type { UsdtChainKey } from "@/lib/payments/chains";

const schema = z.object({
  chain: z.enum(["TRC20", "BSC", "POLYGON", "ETH"]),
  toAddress: z.string().trim().min(10, "请输入有效的 USDT 收款地址"),
  amountUsdt: z.union([z.string(), z.number()]),
});

export async function POST(req: Request) {
  try {
    const user = await requireMarketplaceUser();
    const data = schema.parse(await req.json());
    const amountMicro = parseUsdtToMicro(data.amountUsdt);

    const created = await createWithdrawalRequest({
      userId: user.id,
      chain: data.chain as UsdtChainKey,
      toAddress: data.toAddress,
      amountMicro,
    });

    return NextResponse.json(
      {
        withdrawal: {
          id: created.id,
          chain: created.chain,
          toAddress: created.toAddress,
          amountUsdt: formatUsdt(created.amountMicro),
          networkFeeUsdt: formatUsdt(created.networkFeeMicro),
          netAmountUsdt: formatUsdt(created.netAmountMicro),
          status: created.status,
          createdAt: created.createdAt.toISOString(),
        },
      },
      { status: 201 }
    );
  } catch (err) {
    return handleApiError(err);
  }
}
