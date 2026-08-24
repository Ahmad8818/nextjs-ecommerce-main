import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/authz";
import { ok, fromZod, serverError } from "@/lib/api-response";
import { adminReturnListQuerySchema } from "@/lib/validations/admin";
import { listReturnRequests } from "@/lib/services/return-service";

export const dynamic = "force-dynamic";

/**
 * GET /api/admin/returns — admin-only return-request queue.
 * Approve / reject / refund are applied through the order state machine
 * (PATCH /api/admin/orders/[id]); this endpoint only lists the queue.
 */
export async function GET(req: Request) {
  const gate = await requireAdmin();
  if (gate instanceof NextResponse) return gate;

  const { searchParams } = new URL(req.url);
  const parsed = adminReturnListQuerySchema.safeParse({
    cursor: searchParams.get("cursor") ?? undefined,
    limit: searchParams.get("limit") ?? undefined,
    status: searchParams.get("status") ?? undefined,
  });
  if (!parsed.success) return fromZod(parsed.error);

  try {
    const result = await listReturnRequests(parsed.data);
    return ok(result);
  } catch (error) {
    console.error("[ADMIN_RETURNS_LIST]", error);
    return serverError("Could not load return requests.");
  }
}
