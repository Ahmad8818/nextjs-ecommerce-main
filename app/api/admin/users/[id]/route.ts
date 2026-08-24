import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/authz";
import { ok, fromZod, notFound, serverError } from "@/lib/api-response";
import { userRoleUpdateSchema } from "@/lib/validations/admin";
import {
  getUserForAdmin,
  setUserRole,
  UserServiceError,
} from "@/lib/services/user-service";

export const dynamic = "force-dynamic";

function handleError(scope: string, error: unknown) {
  if (error instanceof UserServiceError) {
    return NextResponse.json(
      { error: error.message, details: error.details },
      { status: error.status }
    );
  }
  console.error(scope, error);
  return serverError("Something went wrong.");
}

/** GET /api/admin/users/[id] — one user's public profile (admin only). */
export async function GET(_req: Request, { params }: { params: { id: string } }) {
  const gate = await requireAdmin();
  if (gate instanceof NextResponse) return gate;

  try {
    const user = await getUserForAdmin(params.id);
    if (!user) return notFound("User not found");
    return ok(user);
  } catch (error) {
    return handleError("[ADMIN_USER_GET]", error);
  }
}

/**
 * PATCH /api/admin/users/[id] — change a user's role (USER ⇄ ADMIN).
 * Server-validated: self-demote and last-admin guards live in the service.
 * `gate.id` (the acting admin) is passed so the service can block self-demotion.
 */
export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  const gate = await requireAdmin();
  if (gate instanceof NextResponse) return gate;

  try {
    const parsed = userRoleUpdateSchema.safeParse(await req.json());
    if (!parsed.success) return fromZod(parsed.error);

    const updated = await setUserRole(gate.id, params.id, parsed.data.role);
    return ok(updated);
  } catch (error) {
    return handleError("[ADMIN_USER_PATCH]", error);
  }
}
