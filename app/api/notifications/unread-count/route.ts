import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/authz";
import { ok, serverError } from "@/lib/api-response";
import { unreadNotificationCount } from "@/lib/services/notification-service";

export const dynamic = "force-dynamic";

/**
 * GET /api/notifications/unread-count — lightweight poll for the bell badge.
 * Admin-only. Returns just the unread count (no list) so the navbar can poll
 * cheaply without fetching notification bodies.
 */
export async function GET() {
  const gate = await requireAdmin();
  if (gate instanceof NextResponse) return gate;

  try {
    const count = await unreadNotificationCount();
    return ok({ count });
  } catch (error) {
    console.error("[NOTIFICATIONS_UNREAD_COUNT]", error);
    return serverError("Could not load unread count.");
  }
}
