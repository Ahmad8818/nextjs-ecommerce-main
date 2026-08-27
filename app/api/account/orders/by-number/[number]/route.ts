import { NextResponse } from "next/server";
import { requireUser } from "@/lib/authz";
import { ok, notFound, serverError } from "@/lib/api-response";
import { getUserOrderByNumber } from "@/lib/services/order-service";

export const dynamic = "force-dynamic";

/**
 * GET /api/account/orders/by-number/[number] — look up one of the user's orders
 * by its human-readable ORD-YYYYMMDD-NNNN. Used by the order-confirmation page
 * (the checkout returns the order number in the success URL). Ownership-scoped.
 */
export async function GET(
  _req: Request,
  { params }: { params: { number: string } }
) {
  const auth = await requireUser();
  if (auth instanceof NextResponse) return auth;

  try {
    const order = await getUserOrderByNumber(auth.id, decodeURIComponent(params.number));
    if (!order) return notFound("Order not found");
    return ok(order);
  } catch (error) {
    console.error("[ACCOUNT_ORDER_BY_NUMBER]", error);
    return serverError("Could not load this order");
  }
}
