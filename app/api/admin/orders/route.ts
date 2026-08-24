import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/authz";
import { ok, fromZod, serverError } from "@/lib/api-response";
import { adminOrderListQuerySchema } from "@/lib/validations/admin";
import { listAllOrders } from "@/lib/services/order-service";

export const dynamic = "force-dynamic";

/**
 * GET /api/admin/orders — admin-only paginated order list (production fields).
 * Replaces the legacy unbounded, IDOR-prone /api/orders read for the admin UI.
 * Filters: status, paymentStatus, q (order number / customer name/email/phone).
 */
export async function GET(req: Request) {
  const gate = await requireAdmin();
  if (gate instanceof NextResponse) return gate;

  const { searchParams } = new URL(req.url);
  const parsed = adminOrderListQuerySchema.safeParse({
    cursor: searchParams.get("cursor") ?? undefined,
    limit: searchParams.get("limit") ?? undefined,
    status: searchParams.get("status") ?? undefined,
    paymentStatus: searchParams.get("paymentStatus") ?? undefined,
    q: searchParams.get("q") ?? undefined,
  });
  if (!parsed.success) return fromZod(parsed.error);

  try {
    const result = await listAllOrders(parsed.data);
    return ok(result);
  } catch (error) {
    console.error("[ADMIN_ORDERS_LIST]", error);
    return serverError("Could not load orders.");
  }
}
