import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/authz";
import { ok, fromZod, serverError } from "@/lib/api-response";
import { adminUserListQuerySchema } from "@/lib/validations/admin";
import { listUsers } from "@/lib/services/user-service";

export const dynamic = "force-dynamic";

/**
 * GET /api/admin/users — cursor-paginated user list (admin only).
 * Replaces the legacy Clerk `clerk/users` endpoint. MongoDB is the source of
 * truth for identity and roles; passwordHash/tokenVersion are never returned.
 */
export async function GET(req: Request) {
  const gate = await requireAdmin();
  if (gate instanceof NextResponse) return gate;

  try {
    const url = new URL(req.url);
    const parsed = adminUserListQuerySchema.safeParse({
      cursor: url.searchParams.get("cursor") ?? undefined,
      limit: url.searchParams.get("limit") ?? undefined,
      role: url.searchParams.get("role") ?? undefined,
      q: url.searchParams.get("q") ?? undefined,
    });
    if (!parsed.success) return fromZod(parsed.error);

    const result = await listUsers(parsed.data);
    return ok(result);
  } catch (error) {
    console.error("[ADMIN_USERS_GET]", error);
    return serverError("Could not load users.");
  }
}
