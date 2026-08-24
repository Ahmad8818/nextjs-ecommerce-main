import { db } from "@/lib/db";
import { resetPasswordSchema } from "@/lib/validations/auth";
import { fromZod, ok, serverError, badRequest, notFound, tooManyRequests } from "@/lib/api-response";
import { consumeOtp } from "@/lib/services/auth-service";
import { hashPassword } from "@/lib/auth/password";
import { destroySession } from "@/lib/auth/session";
import { rateLimit, getClientIp } from "@/lib/rate-limit";

export async function POST(req: Request) {
  try {
    const ip = getClientIp(req);
    if (!rateLimit(`reset-password:${ip}`, 20, 15 * 60 * 1000).success) return tooManyRequests();

    const parsed = resetPasswordSchema.safeParse(await req.json());
    if (!parsed.success) return fromZod(parsed.error);
    const { email, otp, newPassword } = parsed.data;

    const user = await db.user.findUnique({ where: { email } });
    if (!user) return notFound("Account not found.");

    const result = await consumeOtp(email, "PASSWORD_RESET", otp);
    if (!result.ok) return badRequest(result.reason);

    const passwordHash = await hashPassword(newPassword);

    // Bump tokenVersion to invalidate every existing session, and mark the email
    // verified (a successful reset proves inbox ownership).
    await db.user.update({
      where: { id: user.id },
      data: {
        passwordHash,
        emailVerified: true,
        tokenVersion: { increment: 1 },
      },
    });

    // Clear any session on this device so the user re-authenticates with the new password.
    destroySession();

    return ok({ message: "Password updated. Please sign in with your new password." });
  } catch (e) {
    console.error("[AUTH_RESET_PASSWORD]", e);
    return serverError();
  }
}
