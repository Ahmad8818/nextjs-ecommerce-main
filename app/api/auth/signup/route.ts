import { db } from "@/lib/db";
import { signupSchema } from "@/lib/validations/auth";
import { fromZod, ok, serverError, conflict, tooManyRequests } from "@/lib/api-response";
import { hashPassword } from "@/lib/auth/password";
import { issueOtp, initialRole } from "@/lib/services/auth-service";
import { sendOtpEmail } from "@/lib/auth/mailer";
import { rateLimit, getClientIp } from "@/lib/rate-limit";

export async function POST(req: Request) {
  try {
    const ip = getClientIp(req);
    if (!rateLimit(`signup:${ip}`, 10, 60 * 60 * 1000).success) return tooManyRequests();

    const parsed = signupSchema.safeParse(await req.json());
    if (!parsed.success) return fromZod(parsed.error);
    const { name, email, password } = parsed.data;

    const existing = await db.user.findUnique({ where: { email } });

    if (existing?.emailVerified) {
      return conflict("An account with this email already exists. Please sign in.");
    }

    const passwordHash = await hashPassword(password);

    if (existing) {
      // Unverified account (or a Google account adding a password): update + re-verify.
      await db.user.update({
        where: { id: existing.id },
        data: { name, passwordHash },
      });
    } else {
      await db.user.create({
        data: {
          name,
          email,
          passwordHash,
          authProvider: "LOCAL",
          emailVerified: false,
          role: initialRole(email),
        },
      });
    }

    const otp = await issueOtp(email, "EMAIL_VERIFICATION");
    await sendOtpEmail(email, otp);

    return ok({ message: "A 6-digit verification code has been sent to your email.", email });
  } catch (e) {
    console.error("[AUTH_SIGNUP]", e);
    return serverError();
  }
}
