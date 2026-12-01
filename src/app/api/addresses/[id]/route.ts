import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { AppError, handleApiError } from "@/lib/errors";

export async function PATCH(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireAuth();
    const { id } = await context.params;
    const existing = await prisma.shippingAddress.findUnique({ where: { id } });
    if (!existing || existing.userId !== user.id) {
      throw new AppError("地址不存在", 404);
    }

    await prisma.$transaction([
      prisma.shippingAddress.updateMany({
        where: { userId: user.id },
        data: { isDefault: false },
      }),
      prisma.shippingAddress.update({
        where: { id },
        data: { isDefault: true },
      }),
    ]);

    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireAuth();
    const { id } = await context.params;
    const existing = await prisma.shippingAddress.findUnique({ where: { id } });
    if (!existing || existing.userId !== user.id) {
      throw new AppError("地址不存在", 404);
    }

    await prisma.shippingAddress.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
