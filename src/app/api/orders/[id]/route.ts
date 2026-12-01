import { NextResponse } from "next/server";
import QRCode from "qrcode";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { AppError, handleApiError } from "@/lib/errors";
import { expireStaleOrders } from "@/lib/escrow";
import { serializeOrder } from "@/lib/serialize";
import {
  CHAIN_CONFIGS,
  getExplorerTxUrl,
  type UsdtChainKey,
} from "@/lib/payments/chains";
import { getLivePlatformConfig } from "@/lib/platform-config";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireAuth();
    await expireStaleOrders();

    const { id } = await context.params;
    const order = await prisma.order.findUnique({
      where: { id },
      include: {
        items: true,
        buyer: { select: { id: true, username: true, email: true } },
        seller: { select: { id: true, username: true, email: true } },
        review: true,
      },
    });

    if (!order) {
      throw new AppError("订单不存在", 404);
    }
    if (
      order.buyerId !== user.id &&
      order.sellerId !== user.id &&
      user.role !== "ADMIN"
    ) {
      throw new AppError("无权查看该订单", 403);
    }

    const chainKey = order.payChain as UsdtChainKey;
    const chainCfg = CHAIN_CONFIGS[chainKey];

    // Generate clean scannable QR code of the receiving address (works universally across TronLink, OKX, TrustWallet, Binance, MetaMask)
    const qrDataUrl = await QRCode.toDataURL(order.payToAddress, {
      width: 260,
      margin: 2,
      color: { dark: "#0f172a", light: "#ffffff" },
    });

    const serialized = serializeOrder(order);

    // Protect virtual delivery content: never expose if unpaid/cancelled/expired
    if (
      order.status === "PENDING_PAYMENT" ||
      order.status === "CANCELLED" ||
      order.status === "EXPIRED"
    ) {
      serialized.virtualDeliveryContent = null;
    }

    const liveCfg = await getLivePlatformConfig();

    return NextResponse.json({
      order: serialized,
      paymentMeta: {
        qrDataUrl,
        chainConfig: {
          key: chainCfg.key,
          name: chainCfg.name,
          shortName: chainCfg.shortName,
          networkLabel: chainCfg.networkLabel,
          family: chainCfg.family,
          evmChainId: chainCfg.evmChainId,
          evmChainIdHex: chainCfg.evmChainIdHex,
          usdtContract: chainCfg.usdtContract,
          tokenDecimals: chainCfg.tokenDecimals,
          estimatedArrival: chainCfg.estimatedArrival,
        },
        explorerTxUrl: order.txHash ? getExplorerTxUrl(chainKey, order.txHash) : null,
        allowMockPayment: liveCfg.allowMockPayment,
      },
      viewerRole:
        order.buyerId === user.id
          ? "buyer"
          : order.sellerId === user.id
            ? "seller"
            : "admin",
    });
  } catch (err) {
    return handleApiError(err);
  }
}
