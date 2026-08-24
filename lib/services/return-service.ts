import type { Prisma, ReturnStatus } from "@prisma/client";
import { db } from "@/lib/db";

/**
 * Returns admin (Phase 4, Chunk 4).
 *
 * Read-only list of return requests for the admin queue. The actual decision
 * (approve / reject / refund) is NOT a new mutation here — it flows through the
 * order state machine via PATCH /api/admin/orders/[id] (transitionOrder), which
 * keeps the parallel ReturnRequest.status in sync (RETURN_STATUS_SYNC). This
 * service only surfaces the queue with enough order/customer context to act.
 */

const returnInclude = {
  order: {
    select: {
      id: true,
      orderNumber: true,
      orderStatus: true,
      paymentStatus: true,
      totalAmount: true,
      currency: true,
    },
  },
  user: { select: { id: true, name: true, email: true } },
} satisfies Prisma.ReturnRequestInclude;

export type AdminReturnRow = Prisma.ReturnRequestGetPayload<{
  include: typeof returnInclude;
}>;

export interface ReturnListOpts {
  cursor?: string;
  limit: number;
  status?: ReturnStatus;
}

/**
 * Admin: paginated list of return requests (newest first). Caller must
 * requireAdmin. Cursor pagination over (requestedAt desc, id desc).
 */
export async function listReturnRequests(opts: ReturnListOpts) {
  const where: Prisma.ReturnRequestWhereInput = opts.status
    ? { status: opts.status }
    : {};

  const rows = await db.returnRequest.findMany({
    where,
    orderBy: [{ requestedAt: "desc" }, { id: "desc" }],
    include: returnInclude,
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

/** Count of open (REQUESTED) return requests — dashboard/queue badge. */
export async function pendingReturnCount(): Promise<number> {
  return db.returnRequest.count({ where: { status: "REQUESTED" } });
}
