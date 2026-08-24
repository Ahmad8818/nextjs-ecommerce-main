import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/authz";
import { ok, fromZod, serverError } from "@/lib/api-response";
import { notificationReadSchema } from "@/lib/validations/admin";
import {
  markNotificationRead,
  markAllNotificationsRead,
  unreadNotificationCount,
} from "@/lib/services/notification-service";

export const dynamic = "force-dynamic";

/**
 * POST /api/notifications/mark-read — admin-only. Body:
 *   { all: true }   → mark every unread notification read
 *   { id: "<id>" }  → mark one read (idempotent)
 * Returns the updated unread count so the badge can refresh.
 */
export async function POST(req: Request) {
  const gate = await requireAdmin();
  if (gate instanceof NextResponse) return gate;

  const parsed = notificationReadSchema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return fromZod(parsed.error);

  try {
    if (parsed.data.all) {
      await markAllNotificationsRead();
    } else if (parsed.data.id) {
      await markNotificationRead(parsed.data.id);
    }
    const unreadCount = await unreadNotificationCount();
    return ok({ unreadCount });
  } catch (error) {
    console.error("[NOTIFICATIONS_MARK_READ]", error);
    return serverError("Could not update notifications.");
  }
}
