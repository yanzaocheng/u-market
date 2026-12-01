import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { AppError, handleApiError } from "@/lib/errors";
import { getLivePlatformConfig } from "@/lib/platform-config";
import { isValidChainAddress } from "@/lib/payments/chains";

function isSafeLogoUrl(url: string): boolean {
  if (!url) return true;
  return (
    url.startsWith("/") ||
    url.startsWith("https://") ||
    url.startsWith("http://")
  );
}

export async function GET() {
  try {
    await requireAdmin();
    const config = await getLivePlatformConfig();
    return NextResponse.json({ config });
  } catch (err) {
    return handleApiError(err);
  }
}

const patchSchema = z.object({
  // Payment settings
  platformFeeBps: z.number().int().min(0).max(2000).optional(),
  paymentExpiryMinutes: z.number().int().min(5).max(180).optional(),
  trc20Address: z.string().trim().min(10).optional(),
  bscAddress: z.string().trim().min(10).optional(),
  polygonAddress: z.string().trim().min(10).optional(),
  ethAddress: z.string().trim().min(10).optional(),
  allowMockPayment: z.boolean().optional(),
  // Site branding settings
  siteNameZh: z.string().trim().min(1, "中文站点名称不能为空").max(40).optional(),
  siteNameEn: z.string().trim().min(1, "英文站点名称不能为空").max(40).optional(),
  siteSubZh: z.string().trim().max(40).optional(),
  siteSubEn: z.string().trim().max(40).optional(),
  siteTaglineZh: z.string().trim().max(120).optional(),
  siteTaglineEn: z.string().trim().max(160).optional(),
  siteLogoUrl: z.string().trim().max(500).optional(),
  siteFooterText: z.string().trim().max(120).optional(),
  siteNoticeZh: z.string().trim().max(240).optional(),
  siteNoticeEn: z.string().trim().max(240).optional(),
});

export async function PATCH(req: Request) {
  try {
    await requireAdmin();
    const data = patchSchema.parse(await req.json());

    if (data.trc20Address !== undefined && !isValidChainAddress("TRC20", data.trc20Address)) {
      throw new AppError("TRC-20 收款地址格式不正确（需 T 开头 34 位波场地址）", 400);
    }
    if (data.bscAddress !== undefined && !isValidChainAddress("BSC", data.bscAddress)) {
      throw new AppError("BSC 收款地址格式不正确（需 0x 开头 42 位地址）", 400);
    }
    if (data.polygonAddress !== undefined && !isValidChainAddress("POLYGON", data.polygonAddress)) {
      throw new AppError("Polygon 收款地址格式不正确（需 0x 开头 42 位地址）", 400);
    }
    if (data.ethAddress !== undefined && !isValidChainAddress("ETH", data.ethAddress)) {
      throw new AppError("ERC-20 收款地址格式不正确（需 0x 开头 42 位地址）", 400);
    }
    if (data.siteLogoUrl !== undefined && !isSafeLogoUrl(data.siteLogoUrl)) {
      throw new AppError("Logo 地址仅支持本站相对路径或 http(s) 链接", 400);
    }

    const current = await getLivePlatformConfig();
    const merged = {
      platformFeeBps: data.platformFeeBps ?? current.platformFeeBps,
      paymentExpiryMinutes: data.paymentExpiryMinutes ?? current.paymentExpiryMinutes,
      trc20Address: data.trc20Address ?? current.trc20Address,
      bscAddress: data.bscAddress ?? current.bscAddress,
      polygonAddress: data.polygonAddress ?? current.polygonAddress,
      ethAddress: data.ethAddress ?? current.ethAddress,
      allowMockPayment: data.allowMockPayment ?? current.allowMockPayment,
      siteNameZh: data.siteNameZh ?? current.siteNameZh,
      siteNameEn: data.siteNameEn ?? current.siteNameEn,
      siteSubZh: data.siteSubZh ?? current.siteSubZh,
      siteSubEn: data.siteSubEn ?? current.siteSubEn,
      siteTaglineZh: data.siteTaglineZh ?? current.siteTaglineZh,
      siteTaglineEn: data.siteTaglineEn ?? current.siteTaglineEn,
      siteLogoUrl: data.siteLogoUrl ?? current.siteLogoUrl,
      siteFooterText: data.siteFooterText ?? current.siteFooterText,
      siteNoticeZh: data.siteNoticeZh ?? current.siteNoticeZh,
      siteNoticeEn: data.siteNoticeEn ?? current.siteNoticeEn,
    };

    const updated = await prisma.platformConfig.upsert({
      where: { id: "default" },
      create: {
        id: "default",
        ...merged,
      },
      update: merged,
    });

    return NextResponse.json({ config: updated });
  } catch (err) {
    return handleApiError(err);
  }
}
