import { formatPayAmountUsdt, formatUsdt } from "./usdt";

export function parseImages(imagesJson: string | null | undefined): string[] {
  if (!imagesJson) return ["/icon.svg"];
  try {
    const parsed = JSON.parse(imagesJson);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed.filter((x): x is string => typeof x === "string" && x.length > 0);
    }
  } catch {
    // ignore malformed json
  }
  return ["/icon.svg"];
}

export function serializeUser<
  T extends {
    id: string;
    email: string;
    username: string;
    avatarUrl: string | null;
    bio: string | null;
    role: string;
    walletAddress: string | null;
    balanceMicro: bigint;
    frozenMicro: bigint;
    createdAt?: Date;
  },
>(user: T) {
  return {
    id: user.id,
    email: user.email,
    username: user.username,
    avatarUrl: user.avatarUrl,
    bio: user.bio,
    role: user.role,
    walletAddress: user.walletAddress,
    balanceMicro: user.balanceMicro.toString(),
    balanceUsdt: formatUsdt(user.balanceMicro),
    frozenMicro: user.frozenMicro.toString(),
    frozenUsdt: formatUsdt(user.frozenMicro),
    createdAt: user.createdAt?.toISOString(),
  };
}

export function serializeProduct<
  T extends {
    id: string;
    sellerId: string;
    categoryId: string;
    title: string;
    description: string;
    imagesJson: string;
    productType: string;
    virtualDeliveryMode: string | null;
    priceMicro: bigint;
    stock: number;
    condition: string;
    status: string;
    salesCount: number;
    viewCount: number;
    createdAt: Date;
    updatedAt: Date;
    seller?: { id: string; username: string; avatarUrl: string | null; bio?: string | null };
    category?: { id: string; slug: string; name: string; icon: string };
  },
>(product: T) {
  return {
    id: product.id,
    sellerId: product.sellerId,
    categoryId: product.categoryId,
    title: product.title,
    description: product.description,
    images: parseImages(product.imagesJson),
    productType: product.productType as "PHYSICAL" | "VIRTUAL",
    virtualDeliveryMode: product.virtualDeliveryMode as "AUTO_STOCK" | "MANUAL" | null,
    priceMicro: product.priceMicro.toString(),
    priceUsdt: formatUsdt(product.priceMicro),
    stock: product.stock,
    condition: product.condition,
    status: product.status,
    salesCount: product.salesCount,
    viewCount: product.viewCount,
    createdAt: product.createdAt.toISOString(),
    updatedAt: product.updatedAt.toISOString(),
    seller: product.seller,
    category: product.category,
  };
}

export function serializeOrder<
  T extends {
    id: string;
    orderNo: string;
    buyerId: string;
    sellerId: string;
    productType: string;
    status: string;
    subtotalMicro: bigint;
    platformFeeMicro: bigint;
    sellerNetMicro: bigint;
    payChain: string;
    payToAddress: string;
    payAmountMicro: bigint;
    payExpiresAt: Date;
    paidAt: Date | null;
    txHash: string | null;
    buyerNote: string | null;
    shippingSnapshotJson: string | null;
    trackingCarrier: string | null;
    trackingNumber: string | null;
    virtualDeliveryContent: string | null;
    shippedAt: Date | null;
    completedAt: Date | null;
    autoConfirmAt: Date | null;
    refundReason: string | null;
    refundRequestedAt: Date | null;
    adminResolutionNote: string | null;
    createdAt: Date;
    updatedAt: Date;
    buyer?: { id: string; username: string; email?: string };
    seller?: { id: string; username: string; email?: string };
    items?: Array<{
      id: string;
      productId: string;
      titleSnapshot: string;
      imageSnapshot: string;
      unitPriceMicro: bigint;
      quantity: number;
    }>;
    review?: {
      id: string;
      rating: number;
      comment: string;
      createdAt: Date;
    } | null;
  },
>(order: T) {
  let shippingSnapshot: {
    recipientName: string;
    phone: string;
    region: string;
    detailAddress: string;
  } | null = null;
  if (order.shippingSnapshotJson) {
    try {
      shippingSnapshot = JSON.parse(order.shippingSnapshotJson);
    } catch {
      shippingSnapshot = null;
    }
  }

  return {
    id: order.id,
    orderNo: order.orderNo,
    buyerId: order.buyerId,
    sellerId: order.sellerId,
    productType: order.productType as "PHYSICAL" | "VIRTUAL",
    status: order.status,
    subtotalMicro: order.subtotalMicro.toString(),
    subtotalUsdt: formatUsdt(order.subtotalMicro),
    platformFeeMicro: order.platformFeeMicro.toString(),
    platformFeeUsdt: formatUsdt(order.platformFeeMicro),
    sellerNetMicro: order.sellerNetMicro.toString(),
    sellerNetUsdt: formatUsdt(order.sellerNetMicro),
    payChain: order.payChain,
    payToAddress: order.payToAddress,
    payAmountMicro: order.payAmountMicro.toString(),
    payAmountUsdt: formatPayAmountUsdt(order.payAmountMicro),
    payExpiresAt: order.payExpiresAt.toISOString(),
    paidAt: order.paidAt?.toISOString() ?? null,
    txHash: order.txHash,
    buyerNote: order.buyerNote,
    shippingSnapshot,
    trackingCarrier: order.trackingCarrier,
    trackingNumber: order.trackingNumber,
    virtualDeliveryContent: order.virtualDeliveryContent,
    shippedAt: order.shippedAt?.toISOString() ?? null,
    completedAt: order.completedAt?.toISOString() ?? null,
    autoConfirmAt: order.autoConfirmAt?.toISOString() ?? null,
    refundReason: order.refundReason,
    refundRequestedAt: order.refundRequestedAt?.toISOString() ?? null,
    adminResolutionNote: order.adminResolutionNote,
    createdAt: order.createdAt.toISOString(),
    updatedAt: order.updatedAt.toISOString(),
    buyer: order.buyer,
    seller: order.seller,
    items: order.items?.map((it) => ({
      id: it.id,
      productId: it.productId,
      titleSnapshot: it.titleSnapshot,
      imageSnapshot: it.imageSnapshot,
      unitPriceMicro: it.unitPriceMicro.toString(),
      unitPriceUsdt: formatUsdt(it.unitPriceMicro),
      quantity: it.quantity,
    })),
    review: order.review
      ? {
          id: order.review.id,
          rating: order.review.rating,
          comment: order.review.comment,
          createdAt: order.review.createdAt.toISOString(),
        }
      : null,
  };
}
