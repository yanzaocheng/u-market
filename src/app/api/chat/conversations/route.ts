import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { AppError, handleApiError } from "@/lib/errors";
import {
  buildLastMessagePreview,
  getUnreadChatCount,
  normalizeUserPair,
  serializeChatOrder,
  serializeChatProduct,
} from "@/lib/chat";

export async function GET(req: Request) {
  try {
    const user = await requireAuth();
    const { searchParams } = new URL(req.url);
    const q = (searchParams.get("q") || "").trim().toLowerCase();

    const conversations = await prisma.conversation.findMany({
      where: {
        OR: [{ userAId: user.id }, { userBId: user.id }],
      },
      orderBy: { lastMessageAt: "desc" },
      include: {
        userA: {
          select: { id: true, username: true, avatarUrl: true, role: true, isBanned: true },
        },
        userB: {
          select: { id: true, username: true, avatarUrl: true, role: true, isBanned: true },
        },
        lastProduct: {
          select: {
            id: true,
            sellerId: true,
            title: true,
            imagesJson: true,
            priceMicro: true,
            productType: true,
            status: true,
          },
        },
        lastOrder: {
          select: {
            id: true,
            orderNo: true,
            status: true,
            payAmountMicro: true,
            productType: true,
            items: {
              take: 1,
              select: { titleSnapshot: true, imageSnapshot: true },
            },
          },
        },
      },
    });

    const unreadGrouped = await prisma.chatMessage.groupBy({
      by: ["conversationId"],
      where: {
        isRead: false,
        senderId: { not: user.id },
        conversationId: { in: conversations.map((c) => c.id) },
      },
      _count: { _all: true },
    });

    const unreadMap = new Map<string, number>();
    for (const row of unreadGrouped) {
      unreadMap.set(row.conversationId, row._count._all);
    }

    let items = conversations.map((c) => {
      const peer = c.userAId === user.id ? c.userB : c.userA;
      return {
        id: c.id,
        peer,
        lastProduct: serializeChatProduct(c.lastProduct),
        lastOrder: serializeChatOrder(c.lastOrder),
        lastMessageText: c.lastMessageText,
        lastMessageAt: c.lastMessageAt.toISOString(),
        unreadCount: unreadMap.get(c.id) ?? 0,
      };
    });

    if (q) {
      items = items.filter(
        (item) =>
          item.peer.username.toLowerCase().includes(q) ||
          (item.lastProduct?.title.toLowerCase().includes(q) ?? false) ||
          (item.lastMessageText?.toLowerCase().includes(q) ?? false)
      );
    }

    const totalUnread = await getUnreadChatCount(user.id);

    return NextResponse.json({
      conversations: items,
      totalUnread,
    });
  } catch (err) {
    return handleApiError(err);
  }
}

const createConvSchema = z.object({
  peerUserId: z.string().min(1, "缺少对方用户 ID"),
  productId: z.string().optional().nullable(),
  orderId: z.string().optional().nullable(),
  initialMessage: z.string().trim().max(1000).optional(),
});

export async function POST(req: Request) {
  try {
    const user = await requireAuth();
    const body = await req.json();
    const input = createConvSchema.parse(body);

    if (input.peerUserId === user.id) {
      throw new AppError("不能向自己发起私信会话", 400);
    }

    const peer = await prisma.user.findUnique({
      where: { id: input.peerUserId },
      select: { id: true, username: true, isBanned: true },
    });
    if (!peer) {
      throw new AppError("对方用户不存在", 404);
    }
    if (peer.isBanned) {
      throw new AppError("对方账号已被封禁，暂无法发起沟通", 403);
    }

    let validProductId: string | undefined;
    if (input.productId) {
      const product = await prisma.product.findUnique({
        where: { id: input.productId },
        select: { id: true },
      });
      if (product) validProductId = product.id;
    }

    let validOrderId: string | undefined;
    if (input.orderId) {
      const order = await prisma.order.findUnique({
        where: { id: input.orderId },
        select: { id: true, buyerId: true, sellerId: true },
      });
      const participantsMatch =
        order &&
        ((order.buyerId === user.id && order.sellerId === peer.id) ||
          (order.sellerId === user.id && order.buyerId === peer.id) ||
          user.role === "ADMIN");
      if (participantsMatch) validOrderId = order.id;
    }

    const [userAId, userBId] = normalizeUserPair(user.id, peer.id);

    const existing = await prisma.conversation.findUnique({
      where: { userAId_userBId: { userAId, userBId } },
    });

    const conversation = existing
      ? await prisma.conversation.update({
          where: { id: existing.id },
          data: {
            ...(validProductId ? { lastProductId: validProductId } : {}),
            ...(validOrderId ? { lastOrderId: validOrderId } : {}),
          },
        })
      : await prisma.conversation.create({
          data: {
            userAId,
            userBId,
            lastProductId: validProductId ?? null,
            lastOrderId: validOrderId ?? null,
            lastMessageAt: new Date(),
          },
        });

    if (input.initialMessage && input.initialMessage.trim().length > 0) {
      const now = new Date();
      await prisma.$transaction([
        prisma.chatMessage.create({
          data: {
            conversationId: conversation.id,
            senderId: user.id,
            msgType: "TEXT",
            content: input.initialMessage.trim(),
            createdAt: now,
          },
        }),
        prisma.conversation.update({
          where: { id: conversation.id },
          data: {
            lastMessageText: buildLastMessagePreview("TEXT", input.initialMessage),
            lastMessageAt: now,
          },
        }),
      ]);
    }

    return NextResponse.json(
      {
        conversationId: conversation.id,
        created: !existing,
      },
      { status: existing ? 200 : 201 }
    );
  } catch (err) {
    return handleApiError(err);
  }
}
