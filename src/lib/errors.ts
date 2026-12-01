import { NextResponse } from "next/server";
import { ZodError } from "zod";

export class AppError extends Error {
  statusCode: number;
  code: string;

  constructor(message: string, statusCode = 400, code = "BAD_REQUEST") {
    super(message);
    this.name = "AppError";
    this.statusCode = statusCode;
    this.code = code;
  }
}

export function handleApiError(err: unknown) {
  if (err instanceof AppError) {
    return NextResponse.json(
      { error: err.message, code: err.code },
      { status: err.statusCode }
    );
  }
  if (err instanceof ZodError) {
    const first = err.issues[0];
    return NextResponse.json(
      {
        error: first ? `${first.path.join(".") || "参数"}: ${first.message}` : "请求参数格式错误",
        code: "VALIDATION_ERROR",
        issues: err.issues,
      },
      { status: 400 }
    );
  }
  console.error("[API_ERROR]", err);
  return NextResponse.json(
    { error: "服务器内部错误，请稍后重试", code: "INTERNAL_ERROR" },
    { status: 500 }
  );
}
