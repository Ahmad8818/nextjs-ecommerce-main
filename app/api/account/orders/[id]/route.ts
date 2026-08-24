import { NextResponse } from "next/server";
import { requireUser } from "@/lib/authz";
import { ok, notFound, serverError } from "@/lib/api-response";
import { getUserOrder } from "@/lib/services/order-service";

export const dynamic = "force-dynamic";

/**
 * GET /api/account/orders/[id] — full detail for one of the user's orders
 * (items snapshot, payment, status timeline, return request). Ownership is
 * enforced in the service (returns null if not owned → 404).
 */
export async function GET(
  _req: Request,
  { params }: { params: { id: string } }
) {
  const auth = await requireUser();
  if (auth instanceof NextResponse) return auth;

  try {
    const order = await getUserOrder(auth.id, params.id);
    if (!order) return notFound("Order not found");
    return ok(order);
  } catch (error) {
    console.error("[ACCOUNT_ORDER_GET]", error);
    return serverError("Could not load this order");
  }
}
