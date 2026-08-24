import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/authz";
import { ok, fromZod, serverError } from "@/lib/api-response";
import { deliveryChargeUpdateSchema } from "@/lib/validations/store";
import {
  updateDeliveryCharge,
  deleteDeliveryCharge,
} from "@/lib/services/delivery-service";
import { CheckoutError } from "@/lib/services/order-service";

export const dynamic = "force-dynamic";

function handleError(scope: string, error: unknown) {
  if (error instanceof CheckoutError) {
    return NextResponse.json(
      { error: error.message, details: error.details },
      { status: error.status }
    );
  }
  console.error(scope, error);
  return serverError("Something went wrong.");
}

/** PATCH /api/admin/delivery/[id] — update a delivery rule. */
export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  const gate = await requireAdmin();
  if (gate instanceof NextResponse) return gate;
  try {
    const parsed = deliveryChargeUpdateSchema.safeParse(await req.json());
    if (!parsed.success) return fromZod(parsed.error);
    const rule = await updateDeliveryCharge(params.id, parsed.data);
    return ok(rule);
  } catch (error) {
    return handleError("[ADMIN_DELIVERY_PATCH]", error);
  }
}

/** DELETE /api/admin/delivery/[id] — remove a delivery rule. */
export async function DELETE(_req: Request, { params }: { params: { id: string } }) {
  const gate = await requireAdmin();
  if (gate instanceof NextResponse) return gate;
  try {
    await deleteDeliveryCharge(params.id);
    return ok({ ok: true });
  } catch (error) {
    return handleError("[ADMIN_DELIVERY_DELETE]", error);
  }
}
