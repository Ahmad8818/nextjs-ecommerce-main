import { db } from "@/lib/db";
import { changePasswordSchema } from "@/lib/validations/auth";
import {
  fromZod,
  ok,
  serverError,
  badRequest,
  unauthorized,
  tooManyRequests,
} from "@/lib/api-response";
import { getCurrentUser } from "@/lib/authz";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { createSession } from "@/lib/auth/session";
import { rateLimit } from "@/lib/rate-limit";

export async function POST(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) return unauthorized();

    // Defense-in-depth: throttle password-change attempts per account.
    const rl = rateLimit(`change-password:${user.id}`, 5, 60_000);
    if (!rl.success) return tooManyRequests();

    const parsed = changePasswordSchema.safeParse(await req.json());
    if (!parsed.success) return fromZod(parsed.error);
    const { currentPassword, newPassword } = parsed.data;

    if (!user.passwordHash) {
      return badRequest("This account has no password set. Use 'forgot password' to create one.");
    }

    const valid = await verifyPassword(currentPassword, user.passwordHash);
    if (!valid) return badRequest("Current password is incorrect.");

    const passwordHash = await hashPassword(newPassword);

    // Bump tokenVersion to invalidate other sessions, then re-issue one for this device.
    const updated = await db.user.update({
      where: { id: user.id },
      data: { passwordHash, tokenVersion: { increment: 1 } },
    });

    await createSession({
      sub: updated.id,
      email: updated.email,
      role: updated.role,
      tokenVersion: updated.tokenVersion,
    });

    return ok({ message: "Password changed." });
  } catch (e) {
    console.error("[AUTH_CHANGE_PASSWORD]", e);
    return serverError();
  }
}
