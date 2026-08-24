import type { NotificationType } from "@prisma/client";
import { db } from "@/lib/db";

/**
 * Admin notification events (Phase 3 emits; Phase 4 builds the bell UI).
 * De-duplicated: we don't create a second UNREAD notification of the same
 * (type, entityId) — avoids spamming the admin on retries/webhook replays
 * (Phase 4: "no dupes"). Best-effort — never throws into the caller's flow.
 */
export async function createNotification(input: {
  type: NotificationType;
  title: string;
  message: string;
  link?: string;
  entityId?: string;
}): Promise<void> {
  try {
    if (input.entityId) {
      const existing = await db.notification.findFirst({
        where: { type: input.type, entityId: input.entityId, read: false },
        select: { id: true },
      });
      if (existing) return;
    }
    await db.notification.create({
      data: {
        type: input.type,
        title: input.title,
        message: input.message,
        link: input.link,
        entityId: input.entityId,
      },
    });
  } catch (error) {
    console.error("[NOTIFICATION_CREATE]", error);
  }
}

// ── Reads + mutations (Phase 4: admin bell) ───────────────────────────────

export interface NotificationListOpts {
  cursor?: string;
  limit: number;
  unreadOnly?: boolean;
}

/**
 * Cursor-paginated list of admin notifications (newest first). Bounded by
 * `limit` (Performance Rules — never load all). `unreadOnly` filters to the
 * unread bell items. Same (createdAt desc, id desc) + cursor-on-id pattern as
 * the order lists.
 */
export async function listNotifications(opts: NotificationListOpts) {
  const where = opts.unreadOnly ? { read: false } : {};
  const rows = await db.notification.findMany({
    where,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: opts.limit + 1,
    ...(opts.cursor ? { cursor: { id: opts.cursor }, skip: 1 } : {}),
  });
  const hasMore = rows.length > opts.limit;
  const page = hasMore ? rows.slice(0, opts.limit) : rows;
  return {
    items: page,
    nextCursor: hasMore ? page[page.length - 1]!.id : null,
    hasMore,
  };
}

/** Count of unread notifications (cheap poll for the bell badge). */
export async function unreadNotificationCount(): Promise<number> {
  return db.notification.count({ where: { read: false } });
}

/** Mark a single notification read (idempotent; no-op if missing/already read). */
export async function markNotificationRead(id: string): Promise<void> {
  await db.notification.updateMany({ where: { id, read: false }, data: { read: true } });
}

/** Mark every unread notification read; returns how many were updated. */
export async function markAllNotificationsRead(): Promise<number> {
  const res = await db.notification.updateMany({
    where: { read: false },
    data: { read: true },
  });
  return res.count;
}
