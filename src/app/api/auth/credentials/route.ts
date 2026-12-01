import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import {
  hashPassword,
  requireAuth,
  setSessionCookie,
  verifyPassword,
} from "@/lib/auth";
import { AppError, handleApiError } from "@/lib/errors";
import { serializeUser } from "@/lib/serialize";

const credentialsSchema = z
  .object({
    currentPassword: z.string().min(1, "请输入当前密码"),
    newEmail: z
      .string()
      .trim()
      .email("新邮箱格式不正确")
      .max(120)
      .optional()
      .or(z.literal("")),
    newPassword: z
      .string()
      .min(6, "新密码至少需要 6 位字符")
      .max(100)
      .optional()
      .or(z.literal("")),
  })
  .refine(
    (data) =>
      (data.newEmail && data.newEmail.length > 0) ||
      (data.newPassword && data.newPassword.length > 0),
    { message: "请至少填写要修改的新邮箱或新密码" }
  );

export async function PATCH(req: Request) {
  try {
    const current = await requireAuth();
    const body = await req.json();
    const input = credentialsSchema.parse(body);

    const dbUser = await prisma.user.findUnique({
      where: { id: current.id },
    });
    if (!dbUser) {
      throw new AppError("账号不存在", 404);
    }

    const valid = await verifyPassword(input.currentPassword, dbUser.passwordHash);
    if (!valid) {
      throw new AppError("当前密码不正确", 400, "INVALID_CURRENT_PASSWORD");
    }

    const updates: { email?: string; passwordHash?: string } = {};

    const normalizedNewEmail = input.newEmail?.trim().toLowerCase();
    if (normalizedNewEmail && normalizedNewEmail !== dbUser.email.toLowerCase()) {
      const existing = await prisma.user.findUnique({
        where: { email: normalizedNewEmail },
        select: { id: true },
      });
      if (existing && existing.id !== dbUser.id) {
        throw new AppError("该邮箱已被其他账号注册", 409, "EMAIL_TAKEN");
      }
      updates.email = normalizedNewEmail;
    }

    if (input.newPassword && input.newPassword.length > 0) {
      updates.passwordHash = await hashPassword(input.newPassword);
    }

    if (Object.keys(updates).length === 0) {
      throw new AppError("新邮箱与原邮箱一致，未检测到需要修改的内容", 400);
    }

    const updated = await prisma.user.update({
      where: { id: dbUser.id },
      data: updates,
    });

    await setSessionCookie(updated.id, updated.role);

    return NextResponse.json({
      user: serializeUser(updated),
      emailChanged: Boolean(updates.email),
      passwordChanged: Boolean(updates.passwordHash),
    });
  } catch (err) {
    return handleApiError(err);
  }
}
