import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { handleApiError } from "@/lib/errors";

export async function GET() {
  try {
    const user = await requireAuth();
    const addresses = await prisma.shippingAddress.findMany({
      where: { userId: user.id },
      orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }],
    });
    return NextResponse.json({ addresses });
  } catch (err) {
    return handleApiError(err);
  }
}

const addressSchema = z.object({
  recipientName: z.string().trim().min(1, "请填写收货人姓名").max(40),
  phone: z.string().trim().min(5, "请填写有效联系电话").max(30),
  region: z.string().trim().min(2, "请填写所在省市区").max(80),
  detailAddress: z.string().trim().min(3, "请填写详细收货地址").max(200),
  isDefault: z.boolean().optional(),
});

export async function POST(req: Request) {
  try {
    const user = await requireAuth();
    const data = addressSchema.parse(await req.json());

    const existingCount = await prisma.shippingAddress.count({
      where: { userId: user.id },
    });
    const makeDefault = data.isDefault ?? existingCount === 0;

    const address = await prisma.$transaction(async (tx) => {
      if (makeDefault) {
        await tx.shippingAddress.updateMany({
          where: { userId: user.id },
          data: { isDefault: false },
        });
      }
      return tx.shippingAddress.create({
        data: {
          userId: user.id,
          recipientName: data.recipientName,
          phone: data.phone,
          region: data.region,
          detailAddress: data.detailAddress,
          isDefault: makeDefault,
        },
      });
    });

    return NextResponse.json({ address }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
