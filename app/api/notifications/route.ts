import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/authz";
import { ok, fromZod, serverError } from "@/lib/api-response";
import { notificationListQuerySchema } from "@/lib/validations/admin";
import {
  listNotifications,
  unreadNotificationCount,
} from "@/lib/services/notification-service";

export const dynamic = "force-dynamic";

/**
 * GET /api/notifications — admin-only, cursor-paginated notification list
 * (newest first) plus the current unread count for the bell badge.
 * Query: cursor, limit (≤50, default 15), unreadOnly=true.
 */
export async function GET(req: Request) {
  const gate = await requireAdmin();
  if (gate instanceof NextResponse) return gate;

  const { searchParams } = new URL(req.url);
  const parsed = notificationListQuerySchema.safeParse({
    cursor: searchParams.get("cursor") ?? undefined,
    limit: searchParams.get("limit") ?? undefined,
    unreadOnly: searchParams.get("unreadOnly") ?? undefined,
  });
  if (!parsed.success) return fromZod(parsed.error);

  try {
    const [result, unreadCount] = await Promise.all([
      listNotifications(parsed.data),
      unreadNotificationCount(),
    ]);
    return ok({ ...result, unreadCount });
  } catch (error) {
    console.error("[NOTIFICATIONS_LIST]", error);
    return serverError("Could not load notifications.");
  }
}
