import type { Prisma, Role } from "@prisma/client";
import { db } from "@/lib/db";

/**
 * Admin user + role management (Phase 4, Chunk 4).
 *
 * MongoDB is the source of truth for identity and roles (AD-1). This service
 * replaces the legacy Clerk `unsafeMetadata.isAdmin` gate (client-writable →
 * privilege escalation). Role changes are validated server-side here and only
 * reachable through requireAdmin()-gated routes.
 *
 * Guards (Auth/Security Rules): an admin cannot demote themselves, and the
 * store can never be left with zero admins (last-admin guard). Users are never
 * hard-deleted from the admin panel — orders, addresses and return requests
 * reference `userId`, so deletion would orphan immutable order history.
 */

export class UserServiceError extends Error {
  status: number;
  details?: unknown;
  constructor(message: string, status = 400, details?: unknown) {
    super(message);
    this.name = "UserServiceError";
    this.status = status;
    this.details = details;
  }
}

/** Public projection — never leak passwordHash / tokenVersion to the client. */
const publicSelect = {
  id: true,
  email: true,
  name: true,
  image: true,
  phone: true,
  authProvider: true,
  emailVerified: true,
  role: true,
  createdAt: true,
  updatedAt: true,
  _count: { select: { orders: true, addresses: true } },
} satisfies Prisma.UserSelect;

export type AdminUser = Prisma.UserGetPayload<{ select: typeof publicSelect }>;

export interface AdminUserListOpts {
  cursor?: string;
  limit: number;
  q?: string;
  role?: Role;
}

/**
 * Cursor-paginated user list (newest first). Bounded by `limit` (Performance
 * Rules — never load all). `q` matches email/name (case-insensitive); `role`
 * filters USER/ADMIN. Same (createdAt desc, id desc) + cursor-on-id pattern as
 * the order lists.
 */
export async function listUsers(opts: AdminUserListOpts) {
  const and: Prisma.UserWhereInput[] = [];
  if (opts.role) and.push({ role: opts.role });
  const q = opts.q?.trim();
  if (q) {
    and.push({
      OR: [
        { email: { contains: q, mode: "insensitive" } },
        { name: { contains: q, mode: "insensitive" } },
      ],
    });
  }
  const where: Prisma.UserWhereInput = and.length ? { AND: and } : {};

  const rows = await db.user.findMany({
    where,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    select: publicSelect,
    take: opts.limit + 1,
    ...(opts.cursor ? { cursor: { id: opts.cursor }, skip: 1 } : {}),
  });
  const hasMore = rows.length > opts.limit;
  const page = hasMore ? rows.slice(0, opts.limit) : rows;
  return {
    items: page,
    nextCursor: hasMore ? page[page.length - 1]!.id : null,
    hasMore,
  };
}

export async function getUserForAdmin(id: string): Promise<AdminUser | null> {
  return db.user.findUnique({ where: { id }, select: publicSelect });
}

/** Number of ADMIN users — drives the last-admin guard. */
export async function countAdmins(): Promise<number> {
  return db.user.count({ where: { role: "ADMIN" } });
}

/**
 * Change a user's role (USER ⇄ ADMIN), enforced server-side.
 *
 * Role is read live from the DB on every request (getCurrentUser), so a
 * demotion takes effect immediately without a session bump. Guards:
 *  - target must exist (404);
 *  - no-op if the role is unchanged;
 *  - an admin cannot remove their own admin role (self-demote guard);
 *  - the last remaining admin cannot be demoted (last-admin guard).
 */
export async function setUserRole(
  actingUserId: string,
  targetUserId: string,
  nextRole: Role
): Promise<AdminUser> {
  const target = await db.user.findUnique({
    where: { id: targetUserId },
    select: { id: true, role: true },
  });
  if (!target) throw new UserServiceError("User not found", 404);

  if (target.role === nextRole) {
    // Idempotent — return the current public projection unchanged.
    const current = await getUserForAdmin(targetUserId);
    return current!;
  }

  if (nextRole === "USER") {
    if (actingUserId === targetUserId) {
      throw new UserServiceError("You cannot remove your own admin role.", 400);
    }
    const admins = await countAdmins();
    if (admins <= 1) {
      throw new UserServiceError(
        "At least one admin is required. Promote another user before demoting this one.",
        400
      );
    }
  }

  await db.user.update({ where: { id: targetUserId }, data: { role: nextRole } });
  const updated = await getUserForAdmin(targetUserId);
  return updated!;
}
