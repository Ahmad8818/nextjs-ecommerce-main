import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/authz";
import { ok, fromZod, badRequest, notFound, serverError } from "@/lib/api-response";
import { parseMultipart } from "@/lib/http-upload";
import { paymentMethodUpdateSchema } from "@/lib/validations/store";
import {
  getPaymentMethodForAdmin,
  updatePaymentMethod,
  deletePaymentMethod,
} from "@/lib/services/payment-service";
import { CheckoutError } from "@/lib/services/order-service";

export const dynamic = "force-dynamic";

function handleError(scope: string, error: unknown) {
  if (error instanceof Error && /image/i.test(error.message)) {
    return badRequest(error.message);
  }
  if (error instanceof CheckoutError) {
    return NextResponse.json(
      { error: error.message, details: error.details },
      { status: error.status }
    );
  }
  console.error(scope, error);
  return serverError("Something went wrong.");
}

/** GET /api/admin/payment-methods/[id] — detail for the edit form. */
export async function GET(_req: Request, { params }: { params: { id: string } }) {
  const gate = await requireAdmin();
  if (gate instanceof NextResponse) return gate;
  try {
    const method = await getPaymentMethodForAdmin(params.id);
    if (!method) return notFound("Payment method not found");
    return ok(method);
  } catch (error) {
    return handleError("[ADMIN_PAYMENT_METHOD_GET]", error);
  }
}

/** PATCH /api/admin/payment-methods/[id] — update / toggle / replace images. */
export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  const gate = await requireAdmin();
  if (gate instanceof NextResponse) return gate;
  try {
    const { body, files } = await parseMultipart(req, ["logo", "qr"], "payments");
    const parsed = paymentMethodUpdateSchema.safeParse(body);
    if (!parsed.success) return fromZod(parsed.error);

    const method = await updatePaymentMethod(params.id, parsed.data, {
      logo: files.logo,
      qr: files.qr,
    });
    return ok(method);
  } catch (error) {
    return handleError("[ADMIN_PAYMENT_METHOD_PATCH]", error);
  }
}

/** DELETE /api/admin/payment-methods/[id] — blocked if referenced by orders. */
export async function DELETE(_req: Request, { params }: { params: { id: string } }) {
  const gate = await requireAdmin();
  if (gate instanceof NextResponse) return gate;
  try {
    await deletePaymentMethod(params.id);
    return ok({ ok: true });
  } catch (error) {
    return handleError("[ADMIN_PAYMENT_METHOD_DELETE]", error);
  }
}
