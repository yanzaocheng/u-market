import bcrypt from "bcryptjs";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { prisma } from "./prisma";
import { AppError } from "./errors";

export const SESSION_COOKIE_NAME = "umarket_session";

function getJwtSecret(): Uint8Array {
  const secret =
    process.env.JWT_SECRET || "umarket-dev-jwt-secret-change-in-production-2026";
  return new TextEncoder().encode(secret);
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

export async function verifyPassword(
  password: string,
  hash: string
): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export interface SessionPayload {
  userId: string;
  role: string;
}

export async function signSessionToken(payload: SessionPayload): Promise<string> {
  return new SignJWT({ role: payload.role })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(payload.userId)
    .setIssuedAt()
    .setExpirationTime("14d")
    .sign(getJwtSecret());
}

export async function verifySessionToken(
  token: string
): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getJwtSecret());
    if (!payload.sub) return null;
    return {
      userId: payload.sub,
      role: typeof payload.role === "string" ? payload.role : "USER",
    };
  } catch {
    return null;
  }
}

export async function setSessionCookie(userId: string, role: string) {
  const token = await signSessionToken({ userId, role });
  const cookieStore = await cookies();
  const useSecureCookie =
    process.env.COOKIE_SECURE === "true" ||
    (process.env.COOKIE_SECURE === undefined &&
      process.env.NODE_ENV === "production");
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: useSecureCookie,
    path: "/",
    maxAge: 60 * 60 * 24 * 14, // 14 days
  });
}

export async function clearSessionCookie() {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
}

export async function getCurrentUser() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;

  const session = await verifySessionToken(token);
  if (!session) return null;

  const user = await prisma.user.findUnique({
    where: { id: session.userId },
    select: {
      id: true,
      email: true,
      username: true,
      avatarUrl: true,
      bio: true,
      role: true,
      isBanned: true,
      walletAddress: true,
      balanceMicro: true,
      frozenMicro: true,
      createdAt: true,
    },
  });
  if (!user || user.isBanned) return null;
  return user;
}

export async function requireAuth() {
  const user = await getCurrentUser();
  if (!user) {
    throw new AppError("请先登录账号", 401, "UNAUTHORIZED");
  }
  return user;
}

export async function requireAdmin() {
  const user = await requireAuth();
  if (user.role !== "ADMIN") {
    throw new AppError("需要管理员权限", 403, "FORBIDDEN");
  }
  return user;
}

export async function requireMarketplaceUser() {
  const user = await requireAuth();
  if (user.role === "ADMIN") {
    throw new AppError(
      "管理员账号仅限平台总后台治理，不可发布商品、加入购物车或下单购买",
      403,
      "ADMIN_MARKETPLACE_FORBIDDEN"
    );
  }
  return user;
}
