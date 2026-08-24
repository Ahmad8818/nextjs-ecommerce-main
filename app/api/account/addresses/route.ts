import { NextResponse } from "next/server";
import { requireUser } from "@/lib/authz";
import { ok, created, fromZod, serverError } from "@/lib/api-response";
import { addressInputSchema } from "@/lib/validations/checkout";
import { listAddresses, createAddress } from "@/lib/services/address-service";

export const dynamic = "force-dynamic";

/** GET /api/account/addresses — the current user's saved addresses. */
export async function GET() {
  const auth = await requireUser();
  if (auth instanceof NextResponse) return auth;
  try {
    return ok(await listAddresses(auth.id));
  } catch (error) {
    console.error("[ADDRESSES_GET]", error);
    return serverError("Could not load addresses");
  }
}

/** POST /api/account/addresses — add a new address (first one becomes default). */
export async function POST(req: Request) {
  const auth = await requireUser();
  if (auth instanceof NextResponse) return auth;
  try {
    const parsed = addressInputSchema.safeParse(await req.json());
    if (!parsed.success) return fromZod(parsed.error);
    const address = await createAddress(auth.id, parsed.data);
    return created(address);
  } catch (error) {
    console.error("[ADDRESSES_POST]", error);
    return serverError("Could not save address");
  }
}
