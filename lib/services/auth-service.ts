import type { VerificationPurpose } from "@prisma/client";
import { db } from "@/lib/db";
import {
  generateOtp,
  hashOtp,
  verifyOtp,
  otpExpiry,
  OTP_MAX_ATTEMPTS,
  OTP_RESEND_COOLDOWN_MS,
} from "@/lib/auth/otp";

/**
 * Auth service — OTP issuance/consumption shared by signup, resend, verify,
 * forgot/reset password. Keeps route handlers thin.
 */

/** Whether enough time has passed since the last code was issued. */
export async function canResend(
  email: string,
  purpose: VerificationPurpose
): Promise<{ ok: boolean; waitMs: number }> {
  const last = await db.verificationToken.findFirst({
    where: { email, purpose },
    orderBy: { createdAt: "desc" },
  });
  if (!last) return { ok: true, waitMs: 0 };
  const elapsed = Date.now() - last.createdAt.getTime();
  if (elapsed < OTP_RESEND_COOLDOWN_MS) {
    return { ok: false, waitMs: OTP_RESEND_COOLDOWN_MS - elapsed };
  }
  return { ok: true, waitMs: 0 };
}

/**
 * Issue a fresh single-use OTP: invalidates any previous unconsumed codes for
 * this email+purpose, stores the new one hashed, and returns the plaintext OTP
 * (to be emailed — never persisted in plaintext).
 */
export async function issueOtp(
  email: string,
  purpose: VerificationPurpose,
  userId?: string | null
): Promise<string> {
  const otp = generateOtp();
  const tokenHash = await hashOtp(otp);

  await db.verificationToken.updateMany({
    where: { email, purpose, consumed: false },
    data: { consumed: true },
  });

  await db.verificationToken.create({
    data: { email, purpose, tokenHash, expiresAt: otpExpiry(), userId: userId ?? null },
  });

  return otp;
}

export type ConsumeResult =
  | { ok: true; userId: string | null }
  | { ok: false; reason: string };

/**
 * Validate + consume an OTP. Enforces expiry, single-use, and attempt limits.
 * On success the token is marked consumed so it cannot be replayed.
 */
export async function consumeOtp(
  email: string,
  purpose: VerificationPurpose,
  otp: string
): Promise<ConsumeResult> {
  const token = await db.verificationToken.findFirst({
    where: { email, purpose, consumed: false },
    orderBy: { createdAt: "desc" },
  });

  if (!token) return { ok: false, reason: "No active code. Please request a new one." };

  if (token.expiresAt.getTime() < Date.now()) {
    await db.verificationToken.update({ where: { id: token.id }, data: { consumed: true } });
    return { ok: false, reason: "Code expired. Please request a new one." };
  }

  if (token.attempts >= OTP_MAX_ATTEMPTS) {
    await db.verificationToken.update({ where: { id: token.id }, data: { consumed: true } });
    return { ok: false, reason: "Too many attempts. Please request a new one." };
  }

  const valid = await verifyOtp(otp, token.tokenHash);
  if (!valid) {
    await db.verificationToken.update({
      where: { id: token.id },
      data: { attempts: { increment: 1 } },
    });
    return { ok: false, reason: "Invalid code. Please try again." };
  }

  await db.verificationToken.update({ where: { id: token.id }, data: { consumed: true } });
  return { ok: true, userId: token.userId };
}

/** Strip sensitive fields before returning a user to the client. */
export function toPublicUser<T extends { passwordHash: string | null; tokenVersion: number }>(
  user: T
) {
  const { passwordHash, tokenVersion, ...safe } = user;
  return safe;
}

/**
 * Bootstrap role assignment. The first admins can't be promoted by an existing
 * admin (none exist yet), so emails listed in ADMIN_EMAILS become ADMIN on
 * account creation. All subsequent role changes go through admin-only APIs.
 */
export function initialRole(email: string): "USER" | "ADMIN" {
  const admins = (process.env.ADMIN_EMAILS || "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return admins.includes(email.toLowerCase()) ? "ADMIN" : "USER";
}

