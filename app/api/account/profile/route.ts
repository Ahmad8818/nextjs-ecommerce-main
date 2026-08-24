import { NextResponse } from "next/server";
import { requireUser } from "@/lib/authz";
import { ok, fromZod, serverError } from "@/lib/api-response";
import { db } from "@/lib/db";
import { profileUpdateSchema } from "@/lib/validations/checkout";
import { toPublicUser } from "@/lib/services/auth-service";

export const dynamic = "force-dynamic";

/**
 * PUT /api/account/profile — update the current user's name / phone.
 * Email and role are NOT editable here (role changes are admin-only, Phase 4;
 * email changes would need re-verification). GET identity via /api/auth/me.
 */
export async function PUT(req: Request) {
  const auth = await requireUser();
  if (auth instanceof NextResponse) return auth;

  try {
    const parsed = profileUpdateSchema.safeParse(await req.json());
    if (!parsed.success) return fromZod(parsed.error);

    const data: { name?: string; phone?: string | null } = {};
    if (parsed.data.name !== undefined) data.name = parsed.data.name;
    if (parsed.data.phone !== undefined) data.phone = parsed.data.phone ?? null;

    const updated = await db.user.update({ where: { id: auth.id }, data });
    return ok(toPublicUser(updated));
  } catch (error) {
    console.error("[ACCOUNT_PROFILE_PUT]", error);
    return serverError("Could not update your profile");
  }
}
