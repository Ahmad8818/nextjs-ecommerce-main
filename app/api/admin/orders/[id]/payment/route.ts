import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/authz";
import { ok, fromZod, serverError } from "@/lib/api-response";
import { paymentActionSchema } from "@/lib/validations/admin";
import {
  verifyManualPayment,
  rejectManualPayment,
} from "@/lib/services/payment-service";
import { CheckoutError } from "@/lib/services/order-service";

export const dynamic = "force-dynamic";

/**
 * POST /api/admin/orders/[id]/payment — verify or reject a MANUAL payment.
 * Body: { action: "verify" | "reject", reason? }. Verify commits reserved
 * stock (PAYMENT_VERIFIED); reject moves the order to PAYMENT_FAILED and
 * releases stock. Stripe orders are handled by the webhook, never here.
 */
export async function POST(req: Request, { params }: { params: { id: string } }) {
  const gate = await requireAdmin();
  if (gate instanceof NextResponse) return gate;

  try {
    const parsed = paymentActionSchema.safeParse(await req.json());
    if (!parsed.success) return fromZod(parsed.error);

    const order =
      parsed.data.action === "verify"
        ? await verifyManualPayment(gate.id, params.id)
        : await rejectManualPayment(gate.id, params.id, parsed.data.reason!.trim());

    return ok(order);
  } catch (error) {
    if (error instanceof CheckoutError) {
      return NextResponse.json(
        { error: error.message, details: error.details },
        { status: error.status }
      );
    }
    console.error("[ADMIN_ORDER_PAYMENT]", error);
    return serverError("Could not update the payment.");
  }
}
