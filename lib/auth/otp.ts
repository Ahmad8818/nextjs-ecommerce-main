import crypto from "crypto";
import bcrypt from "bcryptjs";

/** 6-digit OTP config. */
export const OTP_TTL_MS = 10 * 60 * 1000; // 10 minutes
export const OTP_MAX_ATTEMPTS = 5;
export const OTP_RESEND_COOLDOWN_MS = 60 * 1000; // 60s between resends

/** Cryptographically-strong 6-digit numeric code, zero-padded. */
export function generateOtp(): string {
  return String(crypto.randomInt(0, 1_000_000)).padStart(6, "0");
}

export async function hashOtp(otp: string): Promise<string> {
  return bcrypt.hash(otp, 10);
}

export async function verifyOtp(otp: string, hash: string): Promise<boolean> {
  return bcrypt.compare(otp, hash);
}

export function otpExpiry(): Date {
  return new Date(Date.now() + OTP_TTL_MS);
}
