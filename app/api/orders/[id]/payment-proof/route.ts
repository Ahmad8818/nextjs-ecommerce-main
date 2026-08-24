import { NextResponse } from "next/server";
import { requireUser } from "@/lib/authz";
import { ok, badRequest, fromZod, serverError } from "@/lib/api-response";
import { paymentProofSchema } from "@/lib/validations/checkout";
import { uploadImage, assertValidImage } from "@/lib/cloudinary";
import { submitPaymentProof } from "@/lib/services/payment-service";
import { CheckoutError } from "@/lib/services/order-service";

export const dynamic = "force-dynamic";

/**
 * POST /api/orders/[id]/payment-proof — customer submits manual-payment details.
 * Multipart: payerName + payerPhone (required), reference (optional), and an
 * optional receipt image (validated + uploaded to Cloudinary, payments folder).
 * Ownership is enforced in the service (userId scope).
 */
export async function POST(
  req: Request,
  { params }: { params: { id: string } }
) {
  const auth = await requireUser();
  if (auth instanceof NextResponse) return auth;

  try {
    const fd = await req.formData();
    const parsed = paymentProofSchema.safeParse({
      payerName: fd.get("payerName") ?? undefined,
      payerPhone: fd.get("payerPhone") ?? undefined,
      reference: fd.get("reference") ?? undefined,
    });
    if (!parsed.success) return fromZod(parsed.error);

    const file = fd.get("file");
    let proof: { url: string; publicId: string } | null = null;
    if (file instanceof File && file.name) {
      assertValidImage(file);
      const buffer = Buffer.from(await file.arrayBuffer());
      const uploaded = await uploadImage(buffer, "payments");
      proof = { url: uploaded.secureUrl, publicId: uploaded.publicId };
    }

    await submitPaymentProof({
      userId: auth.id,
      orderId: params.id,
      payerName: parsed.data.payerName,
      payerPhone: parsed.data.payerPhone,
      reference: parsed.data.reference,
      proof,
    });

    return ok({ ok: true });
  } catch (error) {
    if (error instanceof CheckoutError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    if (error instanceof Error && /image/i.test(error.message)) {
      return badRequest(error.message);
    }
    console.error("[PAYMENT_PROOF_POST]", error);
    return serverError("Could not submit payment details");
  }
}
