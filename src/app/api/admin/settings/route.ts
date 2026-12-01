import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { AppError, handleApiError } from "@/lib/errors";
import { getLivePlatformConfig } from "@/lib/platform-config";
import { isValidChainAddress } from "@/lib/payments/chains";

export async function GET() {
  try {
    await requireAdmin();
    const config = await getLivePlatformConfig();
    return NextResponse.json({ config });
  } catch (err) {
    return handleApiError(err);
  }
}

const patchSchema = z.object({
  platformFeeBps: z.number().int().min(0).max(2000), // 0% ~ 20%
  paymentExpiryMinutes: z.number().int().min(5).max(180),
  trc20Address: z.string().trim().min(10),
  bscAddress: z.string().trim().min(10),
  polygonAddress: z.string().trim().min(10),
  ethAddress: z.string().trim().min(10),
  allowMockPayment: z.boolean(),
});

export async function PATCH(req: Request) {
  try {
    await requireAdmin();
    const data = patchSchema.parse(await req.json());

    if (!isValidChainAddress("TRC20", data.trc20Address)) {
      throw new AppError("TRC-20 收款地址格式不正确（需 T 开头 34 位波场地址）", 400);
    }
    if (!isValidChainAddress("BSC", data.bscAddress)) {
      throw new AppError("BSC 收款地址格式不正确（需 0x 开头 42 位地址）", 400);
    }
    if (!isValidChainAddress("POLYGON", data.polygonAddress)) {
      throw new AppError("Polygon 收款地址格式不正确（需 0x 开头 42 位地址）", 400);
    }
    if (!isValidChainAddress("ETH", data.ethAddress)) {
      throw new AppError("ERC-20 收款地址格式不正确（需 0x 开头 42 位地址）", 400);
    }

    const updated = await prisma.platformConfig.upsert({
      where: { id: "default" },
      create: {
        id: "default",
        ...data,
      },
      update: {
        ...data,
      },
    });

    return NextResponse.json({ config: updated });
  } catch (err) {
    return handleApiError(err);
  }
}
