import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/authz";
import { ok, created, fromZod, serverError } from "@/lib/api-response";
import { deliveryChargeCreateSchema } from "@/lib/validations/store";
import {
  listDeliveryCharges,
  createDeliveryCharge,
} from "@/lib/services/delivery-service";
import { CheckoutError } from "@/lib/services/order-service";

export const dynamic = "force-dynamic";

/** GET /api/admin/delivery — all delivery rules (default first). */
export async function GET() {
  const gate = await requireAdmin();
  if (gate instanceof NextResponse) return gate;
  try {
    const rules = await listDeliveryCharges();
    return ok(rules);
  } catch (error) {
    console.error("[ADMIN_DELIVERY_GET]", error);
    return serverError("Could not load delivery rules.");
  }
}

/** POST /api/admin/delivery — create a delivery rule. */
export async function POST(req: Request) {
  const gate = await requireAdmin();
  if (gate instanceof NextResponse) return gate;
  try {
    const parsed = deliveryChargeCreateSchema.safeParse(await req.json());
    if (!parsed.success) return fromZod(parsed.error);
    const rule = await createDeliveryCharge(parsed.data);
    return created(rule);
  } catch (error) {
    if (error instanceof CheckoutError) {
      return NextResponse.json(
        { error: error.message, details: error.details },
        { status: error.status }
      );
    }
    console.error("[ADMIN_DELIVERY_POST]", error);
    return serverError("Could not create the delivery rule.");
  }
}
