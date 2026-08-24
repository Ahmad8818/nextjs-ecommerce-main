import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/authz";
import { ok, fromZod, serverError } from "@/lib/api-response";
import { sizeUpdateSchema } from "@/lib/validations/admin";
import {
  renameSize,
  deleteSizeSafe,
  SizeServiceError,
} from "@/lib/services/size-service";

export const dynamic = "force-dynamic";

/**
 * Size mutations (admin only). Kept under /api/admin/sizes/[id] because the
 * pre-existing /api/sizes/[id] route is category-scoped (returns a category's
 * sizes for the product forms) — overloading it would be ambiguous.
 */
function handleError(scope: string, error: unknown) {
  if (error instanceof SizeServiceError) {
    return NextResponse.json(
      { error: error.message, details: error.details },
      { status: error.status }
    );
  }
  console.error(scope, error);
  return serverError("Something went wrong.");
}

/** PUT /api/admin/sizes/[id] — rename a size. */
export async function PUT(req: Request, { params }: { params: { id: string } }) {
  const gate = await requireAdmin();
  if (gate instanceof NextResponse) return gate;

  try {
    const parsed = sizeUpdateSchema.safeParse(await req.json());
    if (!parsed.success) return fromZod(parsed.error);
    const size = await renameSize(params.id, parsed.data.name);
    return ok(size);
  } catch (error) {
    return handleError("[ADMIN_SIZE_PUT]", error);
  }
}

/** DELETE /api/admin/sizes/[id] — delete a size (blocked if still referenced). */
export async function DELETE(_req: Request, { params }: { params: { id: string } }) {
  const gate = await requireAdmin();
  if (gate instanceof NextResponse) return gate;

  try {
    const result = await deleteSizeSafe(params.id);
    return ok(result);
  } catch (error) {
    return handleError("[ADMIN_SIZE_DELETE]", error);
  }
}
