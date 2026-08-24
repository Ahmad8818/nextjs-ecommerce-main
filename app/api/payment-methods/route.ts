import { ok, serverError } from "@/lib/api-response";
import { listEnabledPaymentMethods } from "@/lib/services/payment-service";

export const dynamic = "force-dynamic";

/**
 * GET /api/payment-methods — enabled payment methods for checkout.
 * Public read; returns only customer-facing fields (gateway credentials are
 * stripped in the service). Admin CRUD lives in Phase 4.
 */
export async function GET() {
  try {
    return ok(await listEnabledPaymentMethods());
  } catch (error) {
    console.error("[PAYMENT_METHODS_GET]", error);
    return serverError("Could not load payment methods");
  }
}
