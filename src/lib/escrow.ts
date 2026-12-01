import crypto from "crypto";
import type { PrismaClient } from "@prisma/client";
import { prisma as defaultPrisma } from "./prisma";
import { AppError } from "./errors";
import { calculatePlatformFee } from "./usdt";
import {
  getChainConfig,
  isSupportedChain,
  isValidChainAddress,
  type UsdtChainKey,
} from "./payments/chains";
import {
  getLivePlatformConfig,
  getReceivingAddressFromConfig,
} from "./platform-config";
import { allocateUniquePayAmount } from "./payments/amount-allocator";

function generateOrderNo(): string {
  const now = new Date();
  const y = now.getFullYear().toString();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  const rand = crypto.randomBytes(3).toString("hex").toUpperCase();
  return `UM${y}${m}${d}${rand}`;
}

/**
 * Mark expired PENDING_PAYMENT orders as EXPIRED and safely restore product stock.
 */
export async function expireStaleOrders(db: PrismaClient = defaultPrisma) {
  const now = new Date();
  const stale = await db.order.findMany({
    where: {
      status: "PENDING_PAYMENT",
      payExpiresAt: { lt: now },
    },
    include: { items: true },
    take: 50,
  });

  for (const order of stale) {
    await db.$transaction(async (tx) => {
      const updated = await tx.order.updateMany({
        where: { id: order.id, status: "PENDING_PAYMENT" },
        data: { status: "EXPIRED" },
      });
      if (updated.count === 0) return;

      for (const item of order.items) {
        const prod = await tx.product.findUnique({ where: { id: item.productId } });
        if (!prod) continue;
        const newStock = prod.stock + item.quantity;
        await tx.product.update({
          where: { id: prod.id },
          data: {
            stock: newStock,
            status: prod.status === "SOLD_OUT" && newStock > 0 ? "ACTIVE" : prod.status,
          },
        });
      }
    });
  }
}

export interface CreateOrderInput {
  buyerId: string;
  items: Array<{ productId: string; quantity: number }>;
  payChain: UsdtChainKey;
  shippingAddressId?: string;
  shippingSnapshot?: {
    recipientName: string;
    phone: string;
    region: string;
    detailAddress: string;
  };
  buyerNote?: string;
  clearCartItemIds?: string[];
}

export async function createEscrowOrder(
  input: CreateOrderInput,
  db: PrismaClient = defaultPrisma
) {
  if (!isSupportedChain(input.payChain)) {
    throw new AppError("不支持的 USDT 支付公链", 400);
  }
  if (!input.items.length) {
    throw new AppError("下单商品不能为空", 400);
  }

  await expireStaleOrders(db);

  const liveCfg = await getLivePlatformConfig(db);
  const expiryMinutes = Math.max(5, liveCfg.paymentExpiryMinutes || 30);

  return db.$transaction(async (tx) => {
    const productIds = input.items.map((i) => i.productId);
    const products = await tx.product.findMany({
      where: { id: { in: productIds } },
    });

    if (products.length !== productIds.length) {
      throw new AppError("部分商品不存在或已被删除", 404);
    }

    const productMap = new Map(products.map((p) => [p.id, p]));
    const firstProd = productMap.get(input.items[0].productId)!;
    const sellerId = firstProd.sellerId;
    const productType = firstProd.productType;

    if (sellerId === input.buyerId) {
      throw new AppError("不能购买自己发布的商品", 400, "SELF_PURCHASE");
    }

    let subtotalMicro = 0n;
    const orderItemsData: Array<{
      productId: string;
      titleSnapshot: string;
      imageSnapshot: string;
      unitPriceMicro: bigint;
      quantity: number;
    }> = [];

    for (const reqItem of input.items) {
      if (!Number.isInteger(reqItem.quantity) || reqItem.quantity <= 0) {
        throw new AppError("商品购买数量必须为正整数", 400);
      }
      const prod = productMap.get(reqItem.productId)!;
      if (prod.sellerId !== sellerId) {
        throw new AppError("单笔担保订单仅支持同一卖家的商品，请按卖家分组结算", 400);
      }
      if (prod.productType !== productType) {
        throw new AppError("实物商品与虚拟商品请分开下单", 400);
      }
      if (prod.status !== "ACTIVE") {
        throw new AppError(`商品「${prod.title}」当前不可购买`, 400);
      }
      if (prod.stock < reqItem.quantity) {
        throw new AppError(`商品「${prod.title}」库存不足（剩余 ${prod.stock} 件）`, 400);
      }

      // If VIRTUAL + AUTO_STOCK, verify enough unused virtual stock items exist
      if (prod.productType === "VIRTUAL" && prod.virtualDeliveryMode === "AUTO_STOCK") {
        const availableKeys = await tx.virtualStockItem.count({
          where: { productId: prod.id, isUsed: false },
        });
        if (availableKeys < reqItem.quantity) {
          throw new AppError(`商品「${prod.title}」可用卡密库存不足`, 400);
        }
      }

      // Atomic stock decrement
      const remaining = prod.stock - reqItem.quantity;
      await tx.product.update({
        where: { id: prod.id },
        data: {
          stock: remaining,
          status: remaining === 0 ? "SOLD_OUT" : prod.status,
        },
      });

      const images = JSON.parse(prod.imagesJson || "[]") as string[];
      subtotalMicro += prod.priceMicro * BigInt(reqItem.quantity);
      orderItemsData.push({
        productId: prod.id,
        titleSnapshot: prod.title,
        imageSnapshot: images[0] || "/icon.svg",
        unitPriceMicro: prod.priceMicro,
        quantity: reqItem.quantity,
      });
    }

    // Shipping address validation for physical products
    let shippingSnapshotJson: string | null = null;
    if (productType === "PHYSICAL") {
      if (input.shippingAddressId) {
        const addr = await tx.shippingAddress.findFirst({
          where: { id: input.shippingAddressId, userId: input.buyerId },
        });
        if (!addr) {
          throw new AppError("所选收货地址不存在", 400);
        }
        shippingSnapshotJson = JSON.stringify({
          recipientName: addr.recipientName,
          phone: addr.phone,
          region: addr.region,
          detailAddress: addr.detailAddress,
        });
      } else if (input.shippingSnapshot) {
        shippingSnapshotJson = JSON.stringify(input.shippingSnapshot);
      } else {
        throw new AppError("实物商品请填写或选择收货地址", 400);
      }
    }

    const { platformFeeMicro, sellerNetMicro } = calculatePlatformFee(
      subtotalMicro,
      liveCfg.platformFeeBps
    );
    const payToAddress = getReceivingAddressFromConfig(liveCfg, input.payChain);
    const payAmountMicro = await allocateUniquePayAmount(
      tx,
      input.payChain,
      payToAddress,
      subtotalMicro
    );
    const payExpiresAt = new Date(Date.now() + expiryMinutes * 60_000);

    const order = await tx.order.create({
      data: {
        orderNo: generateOrderNo(),
        buyerId: input.buyerId,
        sellerId,
        productType,
        status: "PENDING_PAYMENT",
        subtotalMicro,
        platformFeeMicro,
        sellerNetMicro,
        payChain: input.payChain,
        payToAddress,
        payAmountMicro,
        payExpiresAt,
        buyerNote: input.buyerNote?.trim() || null,
        shippingSnapshotJson,
        items: {
          create: orderItemsData,
        },
      },
      include: {
        items: true,
        buyer: { select: { id: true, username: true, email: true } },
        seller: { select: { id: true, username: true, email: true } },
      },
    });

    if (input.clearCartItemIds && input.clearCartItemIds.length > 0) {
      await tx.cartItem.deleteMany({
        where: {
          userId: input.buyerId,
          id: { in: input.clearCartItemIds },
        },
      });
    }

    return order;
  });
}

/**
 * Switch payment chain on an unpaid order and allocate a fresh unique payment amount.
 */
export async function switchOrderPayChain(
  orderId: string,
  buyerId: string,
  newChain: UsdtChainKey,
  db: PrismaClient = defaultPrisma
) {
  if (!isSupportedChain(newChain)) {
    throw new AppError("不支持的支付公链", 400);
  }
  await expireStaleOrders(db);

  return db.$transaction(async (tx) => {
    const order = await tx.order.findUnique({ where: { id: orderId } });
    if (!order) throw new AppError("订单不存在", 404);
    if (order.buyerId !== buyerId) throw new AppError("无权操作该订单", 403);
    if (order.status !== "PENDING_PAYMENT") {
      throw new AppError("仅待支付订单可切换支付公链", 400);
    }
    if (order.payExpiresAt < new Date()) {
      throw new AppError("订单支付已超时，请重新下单", 400);
    }
    if (order.payChain === newChain) {
      return order;
    }

    const liveCfg = await getLivePlatformConfig(db);
    const payToAddress = getReceivingAddressFromConfig(liveCfg, newChain);
    const payAmountMicro = await allocateUniquePayAmount(
      tx,
      newChain,
      payToAddress,
      order.subtotalMicro
    );

    return tx.order.update({
      where: { id: order.id },
      data: {
        payChain: newChain,
        payToAddress,
        payAmountMicro,
      },
    });
  });
}

/**
 * Atomically mark an order as paid after on-chain verification (or dev mock payment).
 * Enforces txHash uniqueness (anti-replay) and automatically dispenses virtual stock keys if applicable.
 */
export async function confirmOrderPayment(
  orderId: string,
  txHash: string,
  db: PrismaClient = defaultPrisma
) {
  const cleanHash = txHash.trim();
  if (!cleanHash) {
    throw new AppError("交易哈希不能为空", 400);
  }

  return db.$transaction(async (tx) => {
    const order = await tx.order.findUnique({
      where: { id: orderId },
      include: {
        items: {
          include: {
            product: true,
          },
        },
      },
    });

    if (!order) throw new AppError("订单不存在", 404);
    if (order.status !== "PENDING_PAYMENT") {
      throw new AppError("该订单当前不是待支付状态", 409, "INVALID_ORDER_STATUS");
    }
    if (order.payExpiresAt < new Date()) {
      throw new AppError("该订单支付已超时", 400, "ORDER_EXPIRED");
    }

    // Anti-replay: reject if txHash was already used by any order
    const existingTx = await tx.order.findUnique({
      where: { txHash: cleanHash },
      select: { id: true },
    });
    if (existingTx) {
      throw new AppError("该链上交易哈希已被使用，无法重复入账", 409, "TX_REPLAY");
    }

    const now = new Date();
    let autoDeliveredContent: string | null = null;
    let allAutoDelivered = order.productType === "VIRTUAL" && order.items.length > 0;
    const deliveredBlocks: string[] = [];

    for (const item of order.items) {
      // Increment product salesCount
      await tx.product.update({
        where: { id: item.productId },
        data: { salesCount: { increment: item.quantity } },
      });

      if (
        item.product.productType === "VIRTUAL" &&
        item.product.virtualDeliveryMode === "AUTO_STOCK"
      ) {
        const availableItems = await tx.virtualStockItem.findMany({
          where: { productId: item.productId, isUsed: false },
          orderBy: { createdAt: "asc" },
          take: item.quantity,
        });

        if (availableItems.length < item.quantity) {
          // Graceful fallback: mark PAID so seller can manually fulfill
          allAutoDelivered = false;
        } else {
          for (const stockRow of availableItems) {
            await tx.virtualStockItem.update({
              where: { id: stockRow.id },
              data: { isUsed: true, orderId: order.id, usedAt: now },
            });
            deliveredBlocks.push(
              order.items.length > 1
                ? `【${item.titleSnapshot}】\n${stockRow.content}`
                : stockRow.content
            );
          }
        }
      } else {
        allAutoDelivered = false;
      }
    }

    if (allAutoDelivered && deliveredBlocks.length > 0) {
      autoDeliveredContent = deliveredBlocks.join("\n\n---\n\n");
    }

    const nextStatus = autoDeliveredContent ? "SHIPPED" : "PAID";
    const autoConfirmAt = autoDeliveredContent
      ? new Date(now.getTime() + 3 * 24 * 60 * 60_000)
      : null;

    return tx.order.update({
      where: { id: order.id },
      data: {
        status: nextStatus,
        txHash: cleanHash,
        paidAt: now,
        virtualDeliveryContent: autoDeliveredContent,
        shippedAt: autoDeliveredContent ? now : null,
        autoConfirmAt,
      },
      include: {
        items: true,
        buyer: { select: { id: true, username: true, email: true } },
        seller: { select: { id: true, username: true, email: true } },
      },
    });
  });
}

/**
 * Cancel an unpaid order and restore inventory.
 */
export async function cancelUnpaidOrder(
  orderId: string,
  buyerId: string,
  db: PrismaClient = defaultPrisma
) {
  return db.$transaction(async (tx) => {
    const order = await tx.order.findUnique({
      where: { id: orderId },
      include: { items: true },
    });
    if (!order) throw new AppError("订单不存在", 404);
    if (order.buyerId !== buyerId) throw new AppError("无权取消该订单", 403);
    if (order.status !== "PENDING_PAYMENT") {
      throw new AppError("仅待支付订单可以取消", 400);
    }

    const updated = await tx.order.update({
      where: { id: order.id },
      data: { status: "CANCELLED" },
    });

    for (const item of order.items) {
      const prod = await tx.product.findUnique({ where: { id: item.productId } });
      if (!prod) continue;
      const newStock = prod.stock + item.quantity;
      await tx.product.update({
        where: { id: prod.id },
        data: {
          stock: newStock,
          status: prod.status === "SOLD_OUT" && newStock > 0 ? "ACTIVE" : prod.status,
        },
      });
    }

    return updated;
  });
}

/**
 * Seller marks a PAID order as SHIPPED (tracking number for physical, delivery content for virtual).
 */
export async function shipEscrowOrder(
  orderId: string,
  sellerId: string,
  payload: {
    trackingCarrier?: string;
    trackingNumber?: string;
    virtualDeliveryContent?: string;
  },
  db: PrismaClient = defaultPrisma
) {
  return db.$transaction(async (tx) => {
    const order = await tx.order.findUnique({ where: { id: orderId } });
    if (!order) throw new AppError("订单不存在", 404);
    if (order.sellerId !== sellerId) throw new AppError("无权操作该订单", 403);
    if (order.status !== "PAID") {
      throw new AppError("仅已付款订单可执行发货操作", 400);
    }

    const now = new Date();
    if (order.productType === "PHYSICAL") {
      if (!payload.trackingCarrier?.trim() || !payload.trackingNumber?.trim()) {
        throw new AppError("请填写快递公司与运单号", 400);
      }
      return tx.order.update({
        where: { id: order.id },
        data: {
          status: "SHIPPED",
          trackingCarrier: payload.trackingCarrier.trim(),
          trackingNumber: payload.trackingNumber.trim(),
          shippedAt: now,
          autoConfirmAt: new Date(now.getTime() + 7 * 24 * 60 * 60_000),
        },
      });
    } else {
      if (!payload.virtualDeliveryContent?.trim()) {
        throw new AppError("请填写虚拟商品交付内容（如卡密、网盘链接或账号信息）", 400);
      }
      return tx.order.update({
        where: { id: order.id },
        data: {
          status: "SHIPPED",
          virtualDeliveryContent: payload.virtualDeliveryContent.trim(),
          shippedAt: now,
          autoConfirmAt: new Date(now.getTime() + 3 * 24 * 60 * 60_000),
        },
      });
    }
  });
}

/**
 * Buyer confirms receipt -> order transitions to COMPLETED and seller's USDT balance is credited atomically.
 */
export async function confirmReceiptAndSettle(
  orderId: string,
  buyerId: string,
  db: PrismaClient = defaultPrisma
) {
  return db.$transaction(async (tx) => {
    const order = await tx.order.findUnique({ where: { id: orderId } });
    if (!order) throw new AppError("订单不存在", 404);
    if (order.buyerId !== buyerId) throw new AppError("无权确认该订单收货", 403);
    if (order.status !== "SHIPPED") {
      throw new AppError("仅已发货/已交付订单可确认收货", 400);
    }

    const now = new Date();
    const updatedOrder = await tx.order.update({
      where: { id: order.id },
      data: {
        status: "COMPLETED",
        completedAt: now,
      },
    });

    const seller = await tx.user.update({
      where: { id: order.sellerId },
      data: {
        balanceMicro: { increment: order.sellerNetMicro },
      },
    });

    await tx.walletLedger.create({
      data: {
        userId: order.sellerId,
        orderId: order.id,
        type: "ESCROW_RELEASE",
        amountMicro: order.sellerNetMicro,
        frozenDeltaMicro: 0n,
        balanceAfterMicro: seller.balanceMicro,
        frozenAfterMicro: seller.frozenMicro,
        note: `担保交易完成结算（订单 ${order.orderNo}，已扣平台服务费）`,
      },
    });

    return updatedOrder;
  });
}

/**
 * Buyer initiates a refund / dispute request on a PAID or SHIPPED order.
 */
export async function requestOrderRefund(
  orderId: string,
  buyerId: string,
  reason: string,
  db: PrismaClient = defaultPrisma
) {
  const cleanReason = reason.trim();
  if (cleanReason.length < 4) {
    throw new AppError("请填写至少 4 个字的退款原因说明", 400);
  }

  return db.$transaction(async (tx) => {
    const order = await tx.order.findUnique({ where: { id: orderId } });
    if (!order) throw new AppError("订单不存在", 404);
    if (order.buyerId !== buyerId) throw new AppError("无权对该订单申请退款", 403);
    if (order.status !== "PAID" && order.status !== "SHIPPED") {
      throw new AppError("当前订单状态不可申请退款", 400);
    }

    return tx.order.update({
      where: { id: order.id },
      data: {
        status: "REFUND_REQUESTED",
        refundReason: cleanReason,
        refundRequestedAt: new Date(),
      },
    });
  });
}

/**
 * Admin arbitrates a refund dispute: approve -> refund subtotal to buyer's USDT wallet balance;
 * reject -> restore order to SHIPPED (or PAID if never shipped).
 */
export async function resolveOrderRefund(
  orderId: string,
  approve: boolean,
  adminNote: string,
  db: PrismaClient = defaultPrisma
) {
  return db.$transaction(async (tx) => {
    const order = await tx.order.findUnique({ where: { id: orderId } });
    if (!order) throw new AppError("订单不存在", 404);
    if (order.status !== "REFUND_REQUESTED") {
      throw new AppError("该订单不在退款仲裁中", 400);
    }

    if (approve) {
      const updated = await tx.order.update({
        where: { id: order.id },
        data: {
          status: "REFUNDED",
          adminResolutionNote: adminNote.trim() || "管理员核实同意退款，资金已原额退回买家余额",
        },
      });

      const buyer = await tx.user.update({
        where: { id: order.buyerId },
        data: {
          balanceMicro: { increment: order.subtotalMicro },
        },
      });

      await tx.walletLedger.create({
        data: {
          userId: order.buyerId,
          orderId: order.id,
          type: "REFUND_CREDIT",
          amountMicro: order.subtotalMicro,
          frozenDeltaMicro: 0n,
          balanceAfterMicro: buyer.balanceMicro,
          frozenAfterMicro: buyer.frozenMicro,
          note: `担保订单退款入账（订单 ${order.orderNo}）`,
        },
      });

      return updated;
    } else {
      const restoredStatus = order.shippedAt ? "SHIPPED" : "PAID";
      return tx.order.update({
        where: { id: order.id },
        data: {
          status: restoredStatus,
          adminResolutionNote: adminNote.trim() || "管理员仲裁驳回退款申请，恢复正常交易履约",
        },
      });
    }
  });
}

/**
 * Seller/User submits a multi-chain USDT withdrawal request -> atomically freezes available balance.
 */
export async function createWithdrawalRequest(
  params: {
    userId: string;
    chain: UsdtChainKey;
    toAddress: string;
    amountMicro: bigint;
  },
  db: PrismaClient = defaultPrisma
) {
  if (!isSupportedChain(params.chain)) {
    throw new AppError("不支持的提现公链", 400);
  }
  const cleanAddress = params.toAddress.trim();
  if (!isValidChainAddress(params.chain, cleanAddress)) {
    throw new AppError(
      params.chain === "TRC20"
        ? "TRC-20 提现地址格式不正确（需 T 开头 34 位波场地址）"
        : "EVM 提现地址格式不正确（需 0x 开头 42 位钱包地址）",
      400
    );
  }

  const cfg = getChainConfig(params.chain);
  if (params.amountMicro < cfg.minWithdrawMicro) {
    throw new AppError(
      `${cfg.shortName} 最低提现金额为 ${Number(cfg.minWithdrawMicro) / 1_000_000} USDT`,
      400
    );
  }
  if (params.amountMicro <= cfg.withdrawFeeMicro) {
    throw new AppError("提现金额必须大于链上网络手续费", 400);
  }

  return db.$transaction(async (tx) => {
    const user = await tx.user.findUnique({ where: { id: params.userId } });
    if (!user) throw new AppError("用户不存在", 404);
    if (user.balanceMicro < params.amountMicro) {
      throw new AppError("可用 USDT 余额不足", 400, "INSUFFICIENT_BALANCE");
    }

    const updatedUser = await tx.user.update({
      where: { id: user.id },
      data: {
        balanceMicro: { decrement: params.amountMicro },
        frozenMicro: { increment: params.amountMicro },
      },
    });

    const netAmountMicro = params.amountMicro - cfg.withdrawFeeMicro;
    const req = await tx.withdrawalRequest.create({
      data: {
        userId: user.id,
        chain: params.chain,
        toAddress: cleanAddress,
        amountMicro: params.amountMicro,
        networkFeeMicro: cfg.withdrawFeeMicro,
        netAmountMicro,
        status: "PENDING",
      },
    });

    await tx.walletLedger.create({
      data: {
        userId: user.id,
        withdrawalId: req.id,
        type: "WITHDRAW_FREEZE",
        amountMicro: -params.amountMicro,
        frozenDeltaMicro: params.amountMicro,
        balanceAfterMicro: updatedUser.balanceMicro,
        frozenAfterMicro: updatedUser.frozenMicro,
        note: `申请 ${cfg.shortName} 提现冻结（目标地址 ${cleanAddress.slice(0, 6)}...${cleanAddress.slice(-4)}）`,
      },
    });

    return req;
  });
}

/**
 * Admin reviews a pending withdrawal: PAID (deducts frozenMicro & records payoutTxHash)
 * or REJECTED (unfreezes back to available balanceMicro).
 */
export async function reviewWithdrawalRequest(
  params: {
    withdrawalId: string;
    action: "PAID" | "REJECTED";
    payoutTxHash?: string;
    adminNote?: string;
  },
  db: PrismaClient = defaultPrisma
) {
  return db.$transaction(async (tx) => {
    const req = await tx.withdrawalRequest.findUnique({
      where: { id: params.withdrawalId },
    });
    if (!req) throw new AppError("提现申请不存在", 404);
    if (req.status !== "PENDING") {
      throw new AppError("该提现申请已处理完成", 400);
    }

    const now = new Date();
    if (params.action === "PAID") {
      const txHash = params.payoutTxHash?.trim();
      if (!txHash || txHash.length < 8) {
        throw new AppError("确认打款请填写链上打款 TxHash", 400);
      }

      const updatedUser = await tx.user.update({
        where: { id: req.userId },
        data: {
          frozenMicro: { decrement: req.amountMicro },
        },
      });

      const updatedReq = await tx.withdrawalRequest.update({
        where: { id: req.id },
        data: {
          status: "PAID",
          payoutTxHash: txHash,
          adminNote: params.adminNote?.trim() || "链上打款完成",
          reviewedAt: now,
        },
      });

      await tx.walletLedger.create({
        data: {
          userId: req.userId,
          withdrawalId: req.id,
          type: "WITHDRAW_COMPLETE",
          amountMicro: 0n,
          frozenDeltaMicro: -req.amountMicro,
          balanceAfterMicro: updatedUser.balanceMicro,
          frozenAfterMicro: updatedUser.frozenMicro,
          note: `${req.chain} 提现已打款完成（TxHash: ${txHash.slice(0, 14)}...）`,
        },
      });

      return updatedReq;
    } else {
      const updatedUser = await tx.user.update({
        where: { id: req.userId },
        data: {
          frozenMicro: { decrement: req.amountMicro },
          balanceMicro: { increment: req.amountMicro },
        },
      });

      const updatedReq = await tx.withdrawalRequest.update({
        where: { id: req.id },
        data: {
          status: "REJECTED",
          adminNote: params.adminNote?.trim() || "提现申请已驳回，资金已退回可用余额",
          reviewedAt: now,
        },
      });

      await tx.walletLedger.create({
        data: {
          userId: req.userId,
          withdrawalId: req.id,
          type: "WITHDRAW_REJECT_UNFREEZE",
          amountMicro: req.amountMicro,
          frozenDeltaMicro: -req.amountMicro,
          balanceAfterMicro: updatedUser.balanceMicro,
          frozenAfterMicro: updatedUser.frozenMicro,
          note: `提现驳回解冻退回（原因：${params.adminNote?.trim() || "审核未通过"}）`,
        },
      });

      return updatedReq;
    }
  });
}
