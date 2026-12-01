import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { AppError, handleApiError } from "@/lib/errors";
import { formatUsdt, parseUsdtToMicro } from "@/lib/usdt";

const patchUserSchema = z.object({
  isBanned: z.boolean().optional(),
  role: z.enum(["USER", "ADMIN"]).optional(),
  balanceAdjust: z
    .object({
      direction: z.enum(["CREDIT", "DEBIT"]),
      amountUsdt: z.union([z.string(), z.number()]),
      note: z.string().trim().min(2, "调账说明至少 2 个字").max(200),
    })
    .optional(),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await requireAdmin();
    const { id } = await context.params;
    const data = patchUserSchema.parse(await req.json());

    const target = await prisma.user.findUnique({ where: { id } });
    if (!target) {
      throw new AppError("目标用户不存在", 404);
    }

    if (target.id === admin.id) {
      if (data.isBanned === true) {
        throw new AppError("不能禁用当前登录的管理员账号", 400);
      }
      if (data.role === "USER") {
        throw new AppError("不能撤销当前登录账号的管理员权限", 400);
      }
    }

    const updated = await prisma.$transaction(async (tx) => {
      if (data.isBanned !== undefined || data.role !== undefined) {
        await tx.user.update({
          where: { id: target.id },
          data: {
            ...(data.isBanned !== undefined ? { isBanned: data.isBanned } : {}),
            ...(data.role !== undefined ? { role: data.role } : {}),
          },
        });
      }

      if (data.balanceAdjust) {
        const deltaAbs = parseUsdtToMicro(data.balanceAdjust.amountUsdt);
        if (deltaAbs <= 0n) {
          throw new AppError("调账金额必须大于 0 USDT", 400);
        }
        const fresh = await tx.user.findUniqueOrThrow({ where: { id: target.id } });
        const signedDelta =
          data.balanceAdjust.direction === "CREDIT" ? deltaAbs : -deltaAbs;
        if (fresh.balanceMicro + signedDelta < 0n) {
          throw new AppError("用户可用余额不足以扣减该金额", 400);
        }

        const afterUser = await tx.user.update({
          where: { id: target.id },
          data: {
            balanceMicro: { increment: signedDelta },
          },
        });

        await tx.walletLedger.create({
          data: {
            userId: target.id,
            type: "ADMIN_ADJUST",
            amountMicro: signedDelta,
            frozenDeltaMicro: 0n,
            balanceAfterMicro: afterUser.balanceMicro,
            frozenAfterMicro: afterUser.frozenMicro,
            note: `管理员调账 (${admin.username}): ${data.balanceAdjust.note}`,
          },
        });
      }

      return tx.user.findUniqueOrThrow({ where: { id: target.id } });
    });

    return NextResponse.json({
      user: {
        id: updated.id,
        role: updated.role,
        isBanned: updated.isBanned,
        balanceUsdt: formatUsdt(updated.balanceMicro),
        frozenUsdt: formatUsdt(updated.frozenMicro),
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
