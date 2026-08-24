import { SignJWT, jwtVerify, type JWTPayload } from "jose";
import { cookies } from "next/headers";

export const SESSION_COOKIE = "app_session";
const SESSION_MAX_AGE = 60 * 60 * 24 * 30; // 30 days (seconds)

export type AppRole = "USER" | "ADMIN";

export interface SessionPayload extends JWTPayload {
  sub: string; // user id
  email: string;
  role: AppRole;
  tv: number; // tokenVersion — must match the user's current tokenVersion
}

function getSecret(): Uint8Array {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 16) {
    throw new Error("AUTH_SECRET is missing or too short. Set it in .env.local.");
  }
  return new TextEncoder().encode(secret);
}

/** Sign a session JWT (does not set a cookie). */
export async function signSession(payload: {
  sub: string;
  email: string;
  role: AppRole;
  tokenVersion: number;
}): Promise<string> {
  return new SignJWT({ email: payload.email, role: payload.role, tv: payload.tokenVersion })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(payload.sub)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_MAX_AGE}s`)
    .sign(getSecret());
}

/** Verify a session token; returns the payload or null. Edge-safe (jose). */
export async function verifySessionToken(token: string): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getSecret());
    if (!payload.sub || !payload.role || typeof payload.tv !== "number") return null;
    return payload as SessionPayload;
  } catch {
    return null;
  }
}

/** Create a session and set the httpOnly cookie (server actions / route handlers). */
export async function createSession(payload: {
  sub: string;
  email: string;
  role: AppRole;
  tokenVersion: number;
}): Promise<void> {
  const token = await signSession(payload);
  cookies().set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_MAX_AGE,
  });
}

/** Read + verify the current session from the request cookies. */
export async function getSession(): Promise<SessionPayload | null> {
  const token = cookies().get(SESSION_COOKIE)?.value;
  if (!token) return null;
  return verifySessionToken(token);
}

/** Clear the session cookie. */
export function destroySession(): void {
  cookies().delete(SESSION_COOKIE);
}
