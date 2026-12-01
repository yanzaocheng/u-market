import type { PrismaClient } from "@prisma/client";
import { prisma as defaultPrisma } from "./prisma";
import {
  getPlatformReceivingAddress,
  isMockPaymentAllowed,
  type UsdtChainKey,
} from "./payments/chains";

export interface LivePlatformConfig {
  platformFeeBps: number;
  paymentExpiryMinutes: number;
  trc20Address: string;
  bscAddress: string;
  polygonAddress: string;
  ethAddress: string;
  allowMockPayment: boolean;
  updatedAt?: Date;
}

function getEnvDefaults(): LivePlatformConfig {
  const feeBps = Number(process.env.PLATFORM_FEE_BPS ?? "200");
  const expiry = Number(process.env.PAYMENT_EXPIRY_MINUTES ?? "30");
  return {
    platformFeeBps: Number.isFinite(feeBps) ? feeBps : 200,
    paymentExpiryMinutes: Number.isFinite(expiry) && expiry >= 5 ? expiry : 30,
    trc20Address: getPlatformReceivingAddress("TRC20"),
    bscAddress: getPlatformReceivingAddress("BSC"),
    polygonAddress: getPlatformReceivingAddress("POLYGON"),
    ethAddress: getPlatformReceivingAddress("ETH"),
    allowMockPayment: isMockPaymentAllowed(),
  };
}

export async function getLivePlatformConfig(
  db: PrismaClient = defaultPrisma
): Promise<LivePlatformConfig> {
  try {
    const row = await db.platformConfig.findUnique({
      where: { id: "default" },
    });
    if (row) {
      return {
        platformFeeBps: row.platformFeeBps,
        paymentExpiryMinutes: row.paymentExpiryMinutes,
        trc20Address: row.trc20Address,
        bscAddress: row.bscAddress,
        polygonAddress: row.polygonAddress,
        ethAddress: row.ethAddress,
        allowMockPayment: row.allowMockPayment,
        updatedAt: row.updatedAt,
      };
    }
  } catch {
    // Fallback cleanly if table has not been initialized in an isolated test
  }
  return getEnvDefaults();
}

export function getReceivingAddressFromConfig(
  cfg: LivePlatformConfig,
  chain: UsdtChainKey
): string {
  switch (chain) {
    case "TRC20":
      return cfg.trc20Address;
    case "BSC":
      return cfg.bscAddress;
    case "POLYGON":
      return cfg.polygonAddress;
    case "ETH":
      return cfg.ethAddress;
  }
}
