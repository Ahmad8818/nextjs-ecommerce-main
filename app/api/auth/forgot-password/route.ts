import { db } from "@/lib/db";
import { forgotPasswordSchema } from "@/lib/validations/auth";
import { fromZod, ok, serverError, tooManyRequests } from "@/lib/api-response";
import { canResend, issueOtp } from "@/lib/services/auth-service";
import { sendPasswordResetEmail } from "@/lib/auth/mailer";
import { rateLimit, getClientIp } from "@/lib/rate-limit";

export async function POST(req: Request) {
  try {
    const ip = getClientIp(req);
    if (!rateLimit(`forgot-password:${ip}`, 10, 60 * 60 * 1000).success) return tooManyRequests();

    const parsed = forgotPasswordSchema.safeParse(await req.json());
    if (!parsed.success) return fromZod(parsed.error);
    const { email } = parsed.data;

    const user = await db.user.findUnique({ where: { email } });

    // Only local accounts with a password can reset; respond generically regardless.
    const GENERIC = { message: "If an account exists for that email, a reset code has been sent." };

    if (user?.passwordHash) {
      const { ok: allowed } = await canResend(email, "PASSWORD_RESET");
      if (allowed) {
        const otp = await issueOtp(email, "PASSWORD_RESET", user.id);
        await sendPasswordResetEmail(email, otp);
      }
    }

    return ok(GENERIC);
  } catch (e) {
    console.error("[AUTH_FORGOT_PASSWORD]", e);
    return serverError();
  }
}
