import type { PrismaClient } from "@prisma/client";
import { prisma as defaultPrisma } from "./prisma";
import {
  getPlatformReceivingAddress,
  isMockPaymentAllowed,
  type UsdtChainKey,
} from "./payments/chains";

export interface PublicSiteConfig {
  siteNameZh: string;
  siteNameEn: string;
  siteSubZh: string;
  siteSubEn: string;
  siteTaglineZh: string;
  siteTaglineEn: string;
  siteLogoUrl: string;
  siteFooterText: string;
  siteNoticeZh: string;
  siteNoticeEn: string;
}

export interface LivePlatformConfig extends PublicSiteConfig {
  platformFeeBps: number;
  paymentExpiryMinutes: number;
  trc20Address: string;
  bscAddress: string;
  polygonAddress: string;
  ethAddress: string;
  allowMockPayment: boolean;
  updatedAt?: Date;
}

export const DEFAULT_SITE_CONFIG: PublicSiteConfig = {
  siteNameZh: "游鱼市场",
  siteNameEn: "FreeFish",
  siteSubZh: "FreeFish",
  siteSubEn: "Market",
  siteTaglineZh: "个人实物与数字商品 USDT 担保交易市场",
  siteTaglineEn: "Peer-to-Peer Physical & Digital USDT Escrow Marketplace",
  siteLogoUrl: "/logo-freefish.png",
  siteFooterText: "freefish.shop",
  siteNoticeZh: "",
  siteNoticeEn: "",
};

function getEnvDefaults(): LivePlatformConfig {
  const feeBps = Number(process.env.PLATFORM_FEE_BPS ?? "200");
  const expiry = Number(process.env.PAYMENT_EXPIRY_MINUTES ?? "30");
  return {
    ...DEFAULT_SITE_CONFIG,
    platformFeeBps: Number.isFinite(feeBps) ? feeBps : 200,
    paymentExpiryMinutes: Number.isFinite(expiry) && expiry >= 5 ? expiry : 30,
    trc20Address: getPlatformReceivingAddress("TRC20"),
    bscAddress: getPlatformReceivingAddress("BSC"),
    polygonAddress: getPlatformReceivingAddress("POLYGON"),
    ethAddress: getPlatformReceivingAddress("ETH"),
    allowMockPayment: isMockPaymentAllowed(),
  };
}

export function extractPublicSiteConfig(cfg: LivePlatformConfig): PublicSiteConfig {
  return {
    siteNameZh: cfg.siteNameZh || DEFAULT_SITE_CONFIG.siteNameZh,
    siteNameEn: cfg.siteNameEn || DEFAULT_SITE_CONFIG.siteNameEn,
    siteSubZh: cfg.siteSubZh,
    siteSubEn: cfg.siteSubEn,
    siteTaglineZh: cfg.siteTaglineZh || DEFAULT_SITE_CONFIG.siteTaglineZh,
    siteTaglineEn: cfg.siteTaglineEn || DEFAULT_SITE_CONFIG.siteTaglineEn,
    siteLogoUrl: cfg.siteLogoUrl || DEFAULT_SITE_CONFIG.siteLogoUrl,
    siteFooterText: cfg.siteFooterText || DEFAULT_SITE_CONFIG.siteFooterText,
    siteNoticeZh: cfg.siteNoticeZh || "",
    siteNoticeEn: cfg.siteNoticeEn || "",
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
        siteNameZh: row.siteNameZh,
        siteNameEn: row.siteNameEn,
        siteSubZh: row.siteSubZh,
        siteSubEn: row.siteSubEn,
        siteTaglineZh: row.siteTaglineZh,
        siteTaglineEn: row.siteTaglineEn,
        siteLogoUrl: row.siteLogoUrl,
        siteFooterText: row.siteFooterText,
        siteNoticeZh: row.siteNoticeZh,
        siteNoticeEn: row.siteNoticeEn,
        updatedAt: row.updatedAt,
      };
    }
  } catch {
    // Fallback cleanly if table has not been initialized in an isolated test
  }
  return getEnvDefaults();
}

export async function getPublicSiteConfig(
  db: PrismaClient = defaultPrisma
): Promise<PublicSiteConfig> {
  const cfg = await getLivePlatformConfig(db);
  return extractPublicSiteConfig(cfg);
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
