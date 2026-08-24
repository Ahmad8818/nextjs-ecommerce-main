import { db } from "@/lib/db";
import { resendOtpSchema } from "@/lib/validations/auth";
import { fromZod, ok, serverError, tooManyRequests } from "@/lib/api-response";
import { canResend, issueOtp } from "@/lib/services/auth-service";
import { sendOtpEmail } from "@/lib/auth/mailer";
import { rateLimit, getClientIp } from "@/lib/rate-limit";

export async function POST(req: Request) {
  try {
    const ip = getClientIp(req);
    if (!rateLimit(`resend-otp:${ip}`, 10, 60 * 60 * 1000).success) return tooManyRequests();

    const parsed = resendOtpSchema.safeParse(await req.json());
    if (!parsed.success) return fromZod(parsed.error);
    const { email } = parsed.data;

    const user = await db.user.findUnique({ where: { email } });
    // Respond generically whether or not the account exists / is unverified.
    if (!user || user.emailVerified) {
      return ok({ message: "If your account needs verification, a new code has been sent." });
    }

    const { ok: allowed, waitMs } = await canResend(email, "EMAIL_VERIFICATION");
    if (!allowed) {
      return tooManyRequests(
        `Please wait ${Math.ceil(waitMs / 1000)}s before requesting another code.`
      );
    }

    const otp = await issueOtp(email, "EMAIL_VERIFICATION", user.id);
    await sendOtpEmail(email, otp);

    return ok({ message: "A new verification code has been sent.", email });
  } catch (e) {
    console.error("[AUTH_RESEND_OTP]", e);
    return serverError();
  }
}
