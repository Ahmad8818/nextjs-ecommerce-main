import { NextResponse } from "next/server";
import { requireUser } from "@/lib/authz";
import { ok, fromZod, serverError } from "@/lib/api-response";
import { orderListQuerySchema } from "@/lib/validations/checkout";
import { listUserOrders } from "@/lib/services/order-service";

export const dynamic = "force-dynamic";

/**
 * GET /api/account/orders — the current user's orders (infinite/cursor).
 * Scoped to auth.id server-side (no IDOR); optional status filter.
 */
export async function GET(req: Request) {
  const auth = await requireUser();
  if (auth instanceof NextResponse) return auth;

  try {
    const url = new URL(req.url);
    const parsed = orderListQuerySchema.safeParse({
      cursor: url.searchParams.get("cursor") ?? undefined,
      limit: url.searchParams.get("limit") ?? undefined,
      status: url.searchParams.get("status") ?? undefined,
    });
    if (!parsed.success) return fromZod(parsed.error);

    const { cursor, limit, status } = parsed.data;
    return ok(await listUserOrders(auth.id, { cursor, limit, status }));
  } catch (error) {
    console.error("[ACCOUNT_ORDERS_GET]", error);
    return serverError("Could not load your orders");
  }
}
