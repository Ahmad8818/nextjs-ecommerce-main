import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/authz";
import { ok, created, fromZod, badRequest, serverError } from "@/lib/api-response";
import { parseMultipart } from "@/lib/http-upload";
import { paymentMethodCreateSchema } from "@/lib/validations/store";
import {
  listAllPaymentMethods,
  createPaymentMethod,
} from "@/lib/services/payment-service";
import { CheckoutError } from "@/lib/services/order-service";

export const dynamic = "force-dynamic";

/** GET /api/admin/payment-methods — all methods (enabled + disabled). */
export async function GET() {
  const gate = await requireAdmin();
  if (gate instanceof NextResponse) return gate;
  try {
    const methods = await listAllPaymentMethods();
    return ok(methods);
  } catch (error) {
    console.error("[ADMIN_PAYMENT_METHODS_GET]", error);
    return serverError("Could not load payment methods.");
  }
}

/** POST /api/admin/payment-methods — create (optional logo/QR images). */
export async function POST(req: Request) {
  const gate = await requireAdmin();
  if (gate instanceof NextResponse) return gate;

  try {
    const { body, files } = await parseMultipart(req, ["logo", "qr"], "payments");
    const parsed = paymentMethodCreateSchema.safeParse(body);
    if (!parsed.success) return fromZod(parsed.error);

    const method = await createPaymentMethod(parsed.data, {
      logo: files.logo,
      qr: files.qr,
    });
    return created(method);
  } catch (error) {
    if (error instanceof Error && /image/i.test(error.message)) {
      return badRequest(error.message);
    }
    if (error instanceof CheckoutError) {
      return NextResponse.json(
        { error: error.message, details: error.details },
        { status: error.status }
      );
    }
    console.error("[ADMIN_PAYMENT_METHODS_POST]", error);
    return serverError("Could not create the payment method.");
  }
}
