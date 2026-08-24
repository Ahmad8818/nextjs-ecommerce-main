import { db } from "@/lib/db";
import { loginSchema } from "@/lib/validations/auth";
import { fromZod, ok, serverError, unauthorized, tooManyRequests, badRequest } from "@/lib/api-response";
import { verifyPassword } from "@/lib/auth/password";
import { issueOtp, toPublicUser } from "@/lib/services/auth-service";
import { sendOtpEmail } from "@/lib/auth/mailer";
import { createSession } from "@/lib/auth/session";
import { rateLimit, getClientIp } from "@/lib/rate-limit";

export async function POST(req: Request) {
  try {
    const ip = getClientIp(req);
    if (!rateLimit(`login:${ip}`, 20, 15 * 60 * 1000).success) return tooManyRequests();

    const parsed = loginSchema.safeParse(await req.json());
    if (!parsed.success) return fromZod(parsed.error);
    const { email, password } = parsed.data;

    const user = await db.user.findUnique({ where: { email } });

    // Generic message — never reveal whether the email exists.
    const INVALID = "Invalid email or password.";
    if (!user || !user.passwordHash) return unauthorized(INVALID);

    const valid = await verifyPassword(password, user.passwordHash);
    if (!valid) return unauthorized(INVALID);

    // Unverified accounts must complete email verification first.
    if (!user.emailVerified) {
      const otp = await issueOtp(email, "EMAIL_VERIFICATION", user.id);
      await sendOtpEmail(email, otp);
      return badRequest(
        "Please verify your email. We've sent you a fresh verification code.",
        { needsVerification: true, email }
      );
    }

    await createSession({
      sub: user.id,
      email: user.email,
      role: user.role,
      tokenVersion: user.tokenVersion,
    });

    return ok({ message: "Signed in.", user: toPublicUser(user) });
  } catch (e) {
    console.error("[AUTH_LOGIN]", e);
    return serverError();
  }
}
