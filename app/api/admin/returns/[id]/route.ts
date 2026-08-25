import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/authz";
import { notFound, ok, serverError } from "@/lib/api-response";
import { getReturnRequestForAdmin } from "@/lib/services/return-service";

export const dynamic = "force-dynamic";

/** GET /api/admin/returns/[id] - full admin return request detail. */
export async function GET(_req: Request, { params }: { params: { id: string } }) {
  const gate = await requireAdmin();
  if (gate instanceof NextResponse) return gate;

  try {
    const result = await getReturnRequestForAdmin(params.id);
    if (!result) return notFound("Return request not found");
    return ok(result);
  } catch (error) {
    console.error("[ADMIN_RETURN_DETAIL]", error);
    return serverError("Could not load the return request.");
  }
}
