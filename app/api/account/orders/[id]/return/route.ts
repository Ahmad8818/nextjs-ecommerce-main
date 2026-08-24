import { NextResponse } from "next/server";
import { requireUser } from "@/lib/authz";
import { ok, fromZod, serverError } from "@/lib/api-response";
import { returnRequestSchema } from "@/lib/validations/checkout";
import { requestReturn, CheckoutError } from "@/lib/services/order-service";

export const dynamic = "force-dynamic";

/**
 * POST /api/account/orders/[id]/return — request a return for a delivered order.
 * Allowed only from DELIVERED, one request per order (enforced in the service).
 * Admin reviews the request in Phase 4.
 */
export async function POST(
  req: Request,
  { params }: { params: { id: string } }
) {
  const auth = await requireUser();
  if (auth instanceof NextResponse) return auth;

  try {
    const body = await req.json().catch(() => ({}));
    const parsed = returnRequestSchema.safeParse(body);
    if (!parsed.success) return fromZod(parsed.error);

    const order = await requestReturn(auth.id, params.id, {
      reason: parsed.data.reason,
      note: parsed.data.note,
    });
    return ok({ id: order.id, orderStatus: order.orderStatus });
  } catch (error) {
    if (error instanceof CheckoutError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("[ACCOUNT_ORDER_RETURN]", error);
    return serverError("Could not submit your return request");
  }
}
