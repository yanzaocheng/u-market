import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { handleApiError } from "@/lib/errors";
import { getUnreadChatCount } from "@/lib/chat";

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ unreadCount: 0 });
    }
    const unreadCount = await getUnreadChatCount(user.id);
    return NextResponse.json({ unreadCount });
  } catch (err) {
    return handleApiError(err);
  }
}
