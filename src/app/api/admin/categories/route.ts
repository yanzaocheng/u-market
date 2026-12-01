import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { AppError, handleApiError } from "@/lib/errors";

export async function GET() {
  try {
    await requireAdmin();
    const categories = await prisma.category.findMany({
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      include: {
        _count: {
          select: { products: { where: { status: { not: "REMOVED" } } } },
        },
      },
    });

    return NextResponse.json({
      categories: categories.map((c) => ({
        id: c.id,
        slug: c.slug,
        name: c.name,
        icon: c.icon,
        sortOrder: c.sortOrder,
        productCount: c._count.products,
      })),
    });
  } catch (err) {
    return handleApiError(err);
  }
}

const createCategorySchema = z.object({
  name: z.string().trim().min(1, "分类名称不能为空").max(32),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9-]+$/, "Slug 仅允许小写字母、数字与短横线"),
  sortOrder: z.number().int().min(0).max(999).default(10),
});

export async function POST(req: Request) {
  try {
    await requireAdmin();
    const data = createCategorySchema.parse(await req.json());

    const dup = await prisma.category.findUnique({ where: { slug: data.slug } });
    if (dup) throw new AppError("该 Slug 分类已存在", 409);

    const category = await prisma.category.create({
      data: {
        name: data.name,
        slug: data.slug,
        sortOrder: data.sortOrder,
        icon: "Package",
      },
    });

    return NextResponse.json({ category }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
