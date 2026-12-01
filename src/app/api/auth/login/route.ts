import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { setSessionCookie, verifyPassword } from "@/lib/auth";
import { AppError, handleApiError } from "@/lib/errors";
import { serializeUser } from "@/lib/serialize";

const loginSchema = z.object({
  account: z.string().trim().min(1, "请输入邮箱或用户名"),
  password: z.string().min(1, "请输入密码"),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { account, password } = loginSchema.parse(body);

    const user = await prisma.user.findFirst({
      where: {
        OR: [{ email: account.toLowerCase() }, { username: account }],
      },
    });

    if (!user || !(await verifyPassword(password, user.passwordHash))) {
      throw new AppError("账号或密码不正确", 401, "INVALID_CREDENTIALS");
    }
    if (user.isBanned) {
      throw new AppError("该账号已被平台管理员禁用，请联系客服申诉", 403, "ACCOUNT_BANNED");
    }

    await setSessionCookie(user.id, user.role);
    return NextResponse.json({ user: serializeUser(user) });
  } catch (err) {
    return handleApiError(err);
  }
}
