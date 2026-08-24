import { db } from "@/lib/db";
import { verifyOtpSchema } from "@/lib/validations/auth";
import { fromZod, ok, serverError, badRequest, notFound, tooManyRequests } from "@/lib/api-response";
import { consumeOtp, toPublicUser } from "@/lib/services/auth-service";
import { createSession } from "@/lib/auth/session";
import { rateLimit, getClientIp } from "@/lib/rate-limit";

export async function POST(req: Request) {
  try {
    const ip = getClientIp(req);
    if (!rateLimit(`verify-otp:${ip}`, 20, 15 * 60 * 1000).success) return tooManyRequests();

    const parsed = verifyOtpSchema.safeParse(await req.json());
    if (!parsed.success) return fromZod(parsed.error);
    const { email, otp } = parsed.data;

    const user = await db.user.findUnique({ where: { email } });
    if (!user) return notFound("Account not found.");

    const result = await consumeOtp(email, "EMAIL_VERIFICATION", otp);
    if (!result.ok) return badRequest(result.reason);

    const verified = await db.user.update({
      where: { id: user.id },
      data: { emailVerified: true },
    });

    await createSession({
      sub: verified.id,
      email: verified.email,
      role: verified.role,
      tokenVersion: verified.tokenVersion,
    });

    return ok({ message: "Email verified.", user: toPublicUser(verified) });
  } catch (e) {
    console.error("[AUTH_VERIFY_OTP]", e);
    return serverError();
  }
}
