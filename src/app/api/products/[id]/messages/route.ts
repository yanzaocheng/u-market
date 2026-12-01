import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { AppError, handleApiError } from "@/lib/errors";

const msgSchema = z.object({
  content: z.string().trim().min(1, "留言内容不能为空").max(500, "留言最多 500 字"),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireAuth();
    const { id } = await context.params;
    const body = await req.json();
    const { content } = msgSchema.parse(body);

    const product = await prisma.product.findUnique({ where: { id } });
    if (!product || product.status === "REMOVED") {
      throw new AppError("商品不存在", 404);
    }

    const message = await prisma.message.create({
      data: {
        productId: id,
        senderId: user.id,
        content,
      },
      include: {
        sender: { select: { id: true, username: true, avatarUrl: true } },
      },
    });

    return NextResponse.json(
      {
        message: {
          id: message.id,
          content: message.content,
          createdAt: message.createdAt.toISOString(),
          sender: message.sender,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    return handleApiError(err);
  }
}
