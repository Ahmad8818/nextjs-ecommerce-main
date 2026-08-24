import type { User } from "@prisma/client";
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSession } from "@/lib/auth/session";
import { forbidden, unauthorized } from "@/lib/api-response";

/**
 * Server-side authorization helpers. MongoDB is the source of truth — never
 * trust client-provided role/identity. Use these in route handlers and server
 * components. Admin gating is `authenticated AND role === ADMIN`, checked here.
 */

/** Resolve the current app user from the session cookie, or null. */
export async function getCurrentUser(): Promise<User | null> {
  const session = await getSession();
  if (!session?.sub) return null;
  const user = await db.user.findUnique({ where: { id: session.sub } });
  if (!user) return null;
  // Enforce session invalidation: a bumped tokenVersion (e.g. after password
  // reset) makes previously-issued JWTs stale.
  if (user.tokenVersion !== session.tv) return null;
  return user;
}

export function isAdmin(user: User | null | undefined): boolean {
  return user?.role === "ADMIN";
}

/**
 * Route-handler guard. Returns the user, or a NextResponse to return early.
 * Usage:
 *   const auth = await requireUser();
 *   if (auth instanceof NextResponse) return auth;
 *   const user = auth;
 */
export async function requireUser(): Promise<User | NextResponse> {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  return user;
}

/** Route-handler guard requiring an authenticated ADMIN. */
export async function requireAdmin(): Promise<User | NextResponse> {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  if (user.role !== "ADMIN") return forbidden("Admin access required");
  return user;
}
