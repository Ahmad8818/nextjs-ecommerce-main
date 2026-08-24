import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/authz";
import { ok, fromZod, notFound, serverError } from "@/lib/api-response";
import { orderTransitionSchema } from "@/lib/validations/admin";
import {
  getOrderForAdmin,
  nextTransitions,
  transitionOrder,
  CheckoutError,
} from "@/lib/services/order-service";

export const dynamic = "force-dynamic";

/**
 * GET /api/admin/orders/[id] — full admin order detail (no ownership filter).
 * Includes `allowedTransitions` so the UI only offers valid next statuses.
 */
export async function GET(_req: Request, { params }: { params: { id: string } }) {
  const gate = await requireAdmin();
  if (gate instanceof NextResponse) return gate;

  try {
    const order = await getOrderForAdmin(params.id);
    if (!order) return notFound("Order not found");
    return ok({
      ...order,
      allowedTransitions: nextTransitions(order.orderStatus ?? "PENDING"),
    });
  } catch (error) {
    console.error("[ADMIN_ORDER_DETAIL]", error);
    return serverError("Could not load the order.");
  }
}

/**
 * PATCH /api/admin/orders/[id] — apply a validated status transition.
 * The state machine (order-service) rejects arbitrary jumps and runs stock
 * side-effects (commit on PAYMENT_VERIFIED, release on CANCELLED/FAILED).
 */
export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  const gate = await requireAdmin();
  if (gate instanceof NextResponse) return gate;

  try {
    const parsed = orderTransitionSchema.safeParse(await req.json());
    if (!parsed.success) return fromZod(parsed.error);

    const updated = await transitionOrder(params.id, {
      status: parsed.data.status,
      message: parsed.data.message ?? undefined,
      changedBy: gate.id,
    });
    return ok({
      ...updated,
      allowedTransitions: nextTransitions(updated.orderStatus ?? "PENDING"),
    });
  } catch (error) {
    if (error instanceof CheckoutError) {
      return NextResponse.json(
        { error: error.message, details: error.details },
        { status: error.status }
      );
    }
    console.error("[ADMIN_ORDER_TRANSITION]", error);
    return serverError("Could not update the order.");
  }
}
