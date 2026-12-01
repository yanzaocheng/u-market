import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { hashPassword, setSessionCookie } from "@/lib/auth";
import { AppError, handleApiError } from "@/lib/errors";
import { serializeUser } from "@/lib/serialize";

const registerSchema = z.object({
  email: z.string().email("请输入有效的邮箱地址").toLowerCase().trim(),
  username: z
    .string()
    .trim()
    .min(2, "用户名至少 2 个字符")
    .max(24, "用户名最多 24 个字符"),
  password: z.string().min(6, "密码至少 6 位字符").max(64),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const data = registerSchema.parse(body);

    const existing = await prisma.user.findFirst({
      where: {
        OR: [{ email: data.email }, { username: data.username }],
      },
      select: { email: true, username: true },
    });

    if (existing) {
      if (existing.email === data.email) {
        throw new AppError("该邮箱已被注册", 409, "EMAIL_EXISTS");
      }
      throw new AppError("该用户名已被占用", 409, "USERNAME_EXISTS");
    }

    const passwordHash = await hashPassword(data.password);
    const user = await prisma.user.create({
      data: {
        email: data.email,
        username: data.username,
        passwordHash,
        role: "USER",
      },
    });

    await setSessionCookie(user.id, user.role);
    return NextResponse.json({ user: serializeUser(user) }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
