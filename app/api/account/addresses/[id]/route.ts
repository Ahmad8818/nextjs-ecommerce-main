import { NextResponse } from "next/server";
import { requireUser } from "@/lib/authz";
import { ok, badRequest, fromZod, notFound, serverError } from "@/lib/api-response";
import { addressUpdateSchema } from "@/lib/validations/checkout";
import {
  updateAddress,
  deleteAddress,
  setDefaultAddress,
} from "@/lib/services/address-service";

export const dynamic = "force-dynamic";

/** PUT /api/account/addresses/[id] — update an owned address. */
export async function PUT(
  req: Request,
  { params }: { params: { id: string } }
) {
  const auth = await requireUser();
  if (auth instanceof NextResponse) return auth;
  try {
    const parsed = addressUpdateSchema.safeParse(await req.json());
    if (!parsed.success) return fromZod(parsed.error);
    const updated = await updateAddress(auth.id, params.id, parsed.data);
    if (!updated) return notFound("Address not found");
    return ok(updated);
  } catch (error) {
    console.error("[ADDRESS_PUT]", error);
    return serverError("Could not update address");
  }
}

/** PATCH /api/account/addresses/[id] — set as default. */
export async function PATCH(
  _req: Request,
  { params }: { params: { id: string } }
) {
  const auth = await requireUser();
  if (auth instanceof NextResponse) return auth;
  try {
    const done = await setDefaultAddress(auth.id, params.id);
    if (!done) return notFound("Address not found");
    return ok({ ok: true });
  } catch (error) {
    console.error("[ADDRESS_PATCH]", error);
    return serverError("Could not set default address");
  }
}

/** DELETE /api/account/addresses/[id] — remove an owned address. */
export async function DELETE(
  _req: Request,
  { params }: { params: { id: string } }
) {
  const auth = await requireUser();
  if (auth instanceof NextResponse) return auth;
  try {
    const done = await deleteAddress(auth.id, params.id);
    if (!done) return notFound("Address not found");
    return ok({ ok: true });
  } catch (error) {
    console.error("[ADDRESS_DELETE]", error);
    return serverError("Could not delete address");
  }
}
