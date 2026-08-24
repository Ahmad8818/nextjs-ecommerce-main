import { NextResponse } from "next/server";
import { requireUser } from "@/lib/authz";
import { ok, fromZod, serverError } from "@/lib/api-response";
import { cancelOrderSchema } from "@/lib/validations/checkout";
import { cancelOrderAsCustomer, CheckoutError } from "@/lib/services/order-service";

export const dynamic = "force-dynamic";

/**
 * POST /api/account/orders/[id]/cancel — customer cancels their own order.
 * Allowed only while PENDING/PAYMENT_PENDING (enforced in the service);
 * releases any reserved stock.
 */
export async function POST(
  req: Request,
  { params }: { params: { id: string } }
) {
  const auth = await requireUser();
  if (auth instanceof NextResponse) return auth;

  try {
    const body = await req.json().catch(() => ({}));
    const parsed = cancelOrderSchema.safeParse(body);
    if (!parsed.success) return fromZod(parsed.error);

    const order = await cancelOrderAsCustomer(auth.id, params.id, parsed.data.reason);
    return ok({ id: order.id, orderStatus: order.orderStatus });
  } catch (error) {
    if (error instanceof CheckoutError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("[ACCOUNT_ORDER_CANCEL]", error);
    return serverError("Could not cancel this order");
  }
}
