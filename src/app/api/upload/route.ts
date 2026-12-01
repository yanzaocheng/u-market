import { NextResponse } from "next/server";
import crypto from "crypto";
import fs from "fs/promises";
import path from "path";
import { requireAuth } from "@/lib/auth";
import { AppError, handleApiError } from "@/lib/errors";

const MAX_BYTES = 5 * 1024 * 1024; // 5MB
const ALLOWED_MIME: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
};

function detectImageExt(buf: Buffer, fallbackMime: string): string | null {
  if (buf.length < 12) return null;
  // JPEG FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "jpg";
  // PNG 89 50 4E 47
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
    return "png";
  }
  // GIF 47 49 46 38
  if (buf[0] === 0x47 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x38) {
    return "gif";
  }
  // WEBP RIFF....WEBP
  if (
    buf.toString("ascii", 0, 4) === "RIFF" &&
    buf.toString("ascii", 8, 12) === "WEBP"
  ) {
    return "webp";
  }
  return ALLOWED_MIME[fallbackMime] ?? null;
}

export async function POST(req: Request) {
  try {
    await requireAuth();

    const formData = await req.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      throw new AppError("请选择要上传的图片文件", 400);
    }

    if (file.size === 0 || file.size > MAX_BYTES) {
      throw new AppError("图片大小需在 1B ~ 5MB 之间", 400);
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const ext = detectImageExt(buffer, file.type);
    if (!ext) {
      throw new AppError("仅支持 JPG、PNG、WEBP、GIF 格式的图片", 400);
    }

    const filename = `${Date.now()}-${crypto.randomBytes(6).toString("hex")}.${ext}`;
    const uploadsDir = process.env.UPLOAD_DIR || path.join(process.cwd(), "uploads");
    await fs.mkdir(uploadsDir, { recursive: true });
    await fs.writeFile(path.join(uploadsDir, filename), buffer);

    return NextResponse.json({
      url: `/api/uploads/${filename}`,
      filename,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
