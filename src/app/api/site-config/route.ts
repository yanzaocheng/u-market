import { NextResponse } from "next/server";
import { getPublicSiteConfig } from "@/lib/platform-config";
import { handleApiError } from "@/lib/errors";

export async function GET() {
  try {
    const site = await getPublicSiteConfig();
    return NextResponse.json({ site });
  } catch (err) {
    return handleApiError(err);
  }
}
