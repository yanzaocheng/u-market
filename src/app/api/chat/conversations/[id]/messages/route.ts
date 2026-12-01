import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { AppError, handleApiError } from "@/lib/errors";
import {
  buildLastMessagePreview,
  getUnreadChatCount,
  serializeChatOrder,
  serializeChatProduct,
} from "@/lib/chat";

function isSafeImageUrl(url: string): boolean {
  return (
    url.startsWith("/api/uploads/") ||
    url.startsWith("/demo/") ||
    url.startsWith("https://") ||
    url.startsWith("http://")
  );
}

export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireAuth();
    const { id } = await context.params;
    const { searchParams } = new URL(req.url);
    const markRead = searchParams.get("markRead") !== "false";

    const conversation = await prisma.conversation.findUnique({
      where: { id },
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

    if (!conversation) {
      throw new AppError("会话不存在", 404);
    }

    const isParticipant =
      conversation.userAId === user.id || conversation.userBId === user.id;
    if (!isParticipant) {
      throw new AppError("无权访问此私信会话", 403);
    }

    if (markRead) {
      await prisma.chatMessage.updateMany({
        where: {
          conversationId: id,
          senderId: { not: user.id },
          isRead: false,
        },
        data: { isRead: true },
      });
    }

    const messages = await prisma.chatMessage.findMany({
      where: { conversationId: id },
      orderBy: { createdAt: "asc" },
      take: 200,
      include: {
        sender: {
          select: { id: true, username: true, avatarUrl: true, role: true },
        },
        product: {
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
        order: {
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

    const peer =
      conversation.userAId === user.id ? conversation.userB : conversation.userA;

    const totalUnread = await getUnreadChatCount(user.id);

    return NextResponse.json({
      conversation: {
        id: conversation.id,
        peer,
        lastProduct: serializeChatProduct(conversation.lastProduct),
        lastOrder: serializeChatOrder(conversation.lastOrder),
        lastMessageText: conversation.lastMessageText,
        lastMessageAt: conversation.lastMessageAt.toISOString(),
      },
      messages: messages.map((m) => ({
        id: m.id,
        senderId: m.senderId,
        sender: m.sender,
        msgType: m.msgType,
        content: m.content,
        imageUrl: m.imageUrl,
        product: serializeChatProduct(m.product),
        order: serializeChatOrder(m.order),
        isRead: m.isRead,
        createdAt: m.createdAt.toISOString(),
      })),
      totalUnread,
    });
  } catch (err) {
    return handleApiError(err);
  }
}

const sendMsgSchema = z.object({
  msgType: z.enum(["TEXT", "IMAGE", "PRODUCT_CARD", "ORDER_CARD"]).default("TEXT"),
  content: z.string().trim().max(1000).optional().default(""),
  imageUrl: z.string().trim().max(500).optional().nullable(),
  productId: z.string().optional().nullable(),
  orderId: z.string().optional().nullable(),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireAuth();
    const { id } = await context.params;
    const body = await req.json();
    const input = sendMsgSchema.parse(body);

    const conversation = await prisma.conversation.findUnique({
      where: { id },
      include: {
        userA: { select: { id: true, isBanned: true } },
        userB: { select: { id: true, isBanned: true } },
      },
    });

    if (!conversation) {
      throw new AppError("会话不存在", 404);
    }

    const isParticipant =
      conversation.userAId === user.id || conversation.userBId === user.id;
    if (!isParticipant) {
      throw new AppError("无权在此会话发送消息", 403);
    }

    const peer =
      conversation.userAId === user.id ? conversation.userB : conversation.userA;
    if (peer.isBanned) {
      throw new AppError("对方账号已被封禁，暂无法发送消息", 403);
    }

    let finalContent = input.content;
    let finalImageUrl: string | null = null;
    let finalProductId: string | null = null;
    let finalOrderId: string | null = null;
    let previewExtra: string | null = null;

    if (input.msgType === "TEXT") {
      if (!finalContent) {
        throw new AppError("消息内容不能为空", 400);
      }
    } else if (input.msgType === "IMAGE") {
      if (!input.imageUrl || !isSafeImageUrl(input.imageUrl)) {
        throw new AppError("图片地址无效", 400);
      }
      finalImageUrl = input.imageUrl;
    } else if (input.msgType === "PRODUCT_CARD") {
      if (!input.productId) {
        throw new AppError("缺少商品 ID", 400);
      }
      const product = await prisma.product.findUnique({
        where: { id: input.productId },
        select: { id: true, title: true },
      });
      if (!product) {
        throw new AppError("商品不存在", 404);
      }
      finalProductId = product.id;
      previewExtra = product.title;
      if (!finalContent) finalContent = product.title;
    } else if (input.msgType === "ORDER_CARD") {
      if (!input.orderId) {
        throw new AppError("缺少订单 ID", 400);
      }
      const order = await prisma.order.findUnique({
        where: { id: input.orderId },
        select: { id: true, orderNo: true, buyerId: true, sellerId: true },
      });
      if (
        !order ||
        !(
          (order.buyerId === user.id && order.sellerId === peer.id) ||
          (order.sellerId === user.id && order.buyerId === peer.id) ||
          user.role === "ADMIN"
        )
      ) {
        throw new AppError("订单不存在或无权引用", 404);
      }
      finalOrderId = order.id;
      previewExtra = order.orderNo;
      if (!finalContent) finalContent = order.orderNo;
    }

    const now = new Date();
    const preview = buildLastMessagePreview(input.msgType, finalContent, previewExtra);

    const [created] = await prisma.$transaction([
      prisma.chatMessage.create({
        data: {
          conversationId: id,
          senderId: user.id,
          msgType: input.msgType,
          content: finalContent,
          imageUrl: finalImageUrl,
          productId: finalProductId,
          orderId: finalOrderId,
          isRead: false,
          createdAt: now,
        },
        include: {
          sender: {
            select: { id: true, username: true, avatarUrl: true, role: true },
          },
          product: {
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
          order: {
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
      }),
      prisma.conversation.update({
        where: { id },
        data: {
          lastMessageText: preview,
          lastMessageAt: now,
          ...(finalProductId ? { lastProductId: finalProductId } : {}),
          ...(finalOrderId ? { lastOrderId: finalOrderId } : {}),
        },
      }),
    ]);

    return NextResponse.json(
      {
        message: {
          id: created.id,
          senderId: created.senderId,
          sender: created.sender,
          msgType: created.msgType,
          content: created.content,
          imageUrl: created.imageUrl,
          product: serializeChatProduct(created.product),
          order: serializeChatOrder(created.order),
          isRead: created.isRead,
          createdAt: created.createdAt.toISOString(),
        },
      },
      { status: 201 }
    );
  } catch (err) {
    return handleApiError(err);
  }
}
