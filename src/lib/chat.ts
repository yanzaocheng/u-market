import { prisma } from "@/lib/prisma";
import { formatUsdt } from "@/lib/usdt";
import { parseImages } from "@/lib/serialize";

export function normalizeUserPair(id1: string, id2: string): [string, string] {
  return id1 < id2 ? [id1, id2] : [id2, id1];
}

export async function getUnreadChatCount(userId: string): Promise<number> {
  return prisma.chatMessage.count({
    where: {
      isRead: false,
      senderId: { not: userId },
      conversation: {
        OR: [{ userAId: userId }, { userBId: userId }],
      },
    },
  });
}

export function buildLastMessagePreview(
  msgType: string,
  content: string,
  extraTitle?: string | null
): string {
  if (msgType === "IMAGE") {
    return content.trim() ? `[IMAGE] ${content.trim().slice(0, 60)}` : "[IMAGE]";
  }
  if (msgType === "PRODUCT_CARD") {
    const label = extraTitle || content || "";
    return `[PRODUCT_CARD] ${label.slice(0, 80)}`.trim();
  }
  if (msgType === "ORDER_CARD") {
    const label = extraTitle || content || "";
    return `[ORDER_CARD] ${label.slice(0, 80)}`.trim();
  }
  return content.trim().slice(0, 120);
}

export interface SerializedChatProduct {
  id: string;
  sellerId: string;
  title: string;
  image: string;
  priceUsdt: string;
  productType: string;
  status: string;
}

export function serializeChatProduct(
  p: {
    id: string;
    sellerId: string;
    title: string;
    imagesJson: string;
    priceMicro: bigint;
    productType: string;
    status: string;
  } | null
): SerializedChatProduct | null {
  if (!p) return null;
  const images = parseImages(p.imagesJson);
  return {
    id: p.id,
    sellerId: p.sellerId,
    title: p.title,
    image: images[0] || "/demo/ai-pass.svg",
    priceUsdt: formatUsdt(p.priceMicro, 2, 2),
    productType: p.productType,
    status: p.status,
  };
}

export interface SerializedChatOrder {
  id: string;
  orderNo: string;
  status: string;
  payAmountUsdt: string;
  productType: string;
  firstItemTitle: string;
  firstItemImage: string;
}

export function serializeChatOrder(
  o: {
    id: string;
    orderNo: string;
    status: string;
    payAmountMicro: bigint;
    productType: string;
    items: Array<{ titleSnapshot: string; imageSnapshot: string }>;
  } | null
): SerializedChatOrder | null {
  if (!o) return null;
  const first = o.items[0];
  return {
    id: o.id,
    orderNo: o.orderNo,
    status: o.status,
    payAmountUsdt: formatUsdt(o.payAmountMicro, 2, 2),
    productType: o.productType,
    firstItemTitle: first?.titleSnapshot || o.orderNo,
    firstItemImage: first?.imageSnapshot || "/demo/ai-pass.svg",
  };
}
