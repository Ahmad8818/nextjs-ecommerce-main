import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/authz";
import { ok, fromZod, serverError } from "@/lib/api-response";
import { paymentMethodReorderSchema } from "@/lib/validations/store";
import { reorderPaymentMethods } from "@/lib/services/payment-service";

export const dynamic = "force-dynamic";

/**
 * POST /api/admin/payment-methods/reorder — persist a new display order.
 * Body: { orderedIds: string[] } (index → sortOrder).
 */
export async function POST(req: Request) {
  const gate = await requireAdmin();
  if (gate instanceof NextResponse) return gate;

  try {
    const parsed = paymentMethodReorderSchema.safeParse(await req.json());
    if (!parsed.success) return fromZod(parsed.error);
    await reorderPaymentMethods(parsed.data.orderedIds);
    return ok({ ok: true });
  } catch (error) {
    console.error("[ADMIN_PAYMENT_METHODS_REORDER]", error);
    return serverError("Could not reorder payment methods.");
  }
}
