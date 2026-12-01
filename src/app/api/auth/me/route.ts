import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser, requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/errors";
import { serializeUser } from "@/lib/serialize";
import { getUnreadChatCount } from "@/lib/chat";
import { getLivePlatformConfig } from "@/lib/platform-config";

export async function GET() {
  try {
    const [user, cfg] = await Promise.all([
      getCurrentUser(),
      getLivePlatformConfig(),
    ]);
    if (!user) {
      return NextResponse.json({
        user: null,
        cartCount: 0,
        unreadChatCount: 0,
        demoMode: cfg.allowMockPayment,
      });
    }

    const [cartAgg, unreadChatCount] = await Promise.all([
      prisma.cartItem.aggregate({
        where: { userId: user.id },
        _sum: { quantity: true },
      }),
      getUnreadChatCount(user.id),
    ]);

    return NextResponse.json({
      user: serializeUser(user),
      cartCount: cartAgg._sum.quantity ?? 0,
      unreadChatCount,
      demoMode: cfg.allowMockPayment,
    });
  } catch (err) {
    return handleApiError(err);
  }
}

const updateProfileSchema = z.object({
  username: z.string().trim().min(2).max(24).optional(),
  bio: z.string().trim().max(240).optional().nullable(),
  walletAddress: z.string().trim().max(80).optional().nullable(),
  avatarUrl: z.string().trim().max(300).optional().nullable(),
});

export async function PATCH(req: Request) {
  try {
    const current = await requireAuth();
    const body = await req.json();
    const data = updateProfileSchema.parse(body);

    const updated = await prisma.user.update({
      where: { id: current.id },
      data: {
        ...(data.username !== undefined ? { username: data.username } : {}),
        ...(data.bio !== undefined ? { bio: data.bio || null } : {}),
        ...(data.walletAddress !== undefined
          ? { walletAddress: data.walletAddress || null }
          : {}),
        ...(data.avatarUrl !== undefined ? { avatarUrl: data.avatarUrl || null } : {}),
      },
    });

    return NextResponse.json({ user: serializeUser(updated) });
  } catch (err) {
    return handleApiError(err);
  }
}
