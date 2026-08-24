import { currentUser } from "@clerk/nextjs";
import { db } from "@/lib/db";
import { ok, serverError, unauthorized, badRequest } from "@/lib/api-response";
import { createSession } from "@/lib/auth/session";
import { toPublicUser, initialRole } from "@/lib/services/auth-service";

/**
 * Bridge Clerk (Google OAuth ONLY) → local app session.
 *
 * Clerk is never the app's authorization layer. After the client completes the
 * Google OAuth flow in Clerk, it calls this route. We read the Clerk session
 * SERVER-SIDE (currentUser) — the client cannot forge it — then find/create the
 * matching local User (MongoDB = source of truth) and issue OUR httpOnly JWT
 * session. All authz from that point uses the local session/role.
 */
export async function POST() {
  try {
    const clerkUser = await currentUser();
    if (!clerkUser) return unauthorized("No Google session found. Please sign in with Google first.");

    const email = clerkUser.emailAddresses
      .find((e) => e.id === clerkUser.primaryEmailAddressId)
      ?.emailAddress?.trim()
      .toLowerCase();

    if (!email) return badRequest("Your Google account did not provide an email address.");

    const name =
      [clerkUser.firstName, clerkUser.lastName].filter(Boolean).join(" ").trim() ||
      clerkUser.username ||
      email.split("@")[0];
    const image = clerkUser.imageUrl || null;
    const clerkUserId = clerkUser.id;

    const existing = await db.user.findUnique({ where: { email } });

    let user;
    if (existing) {
      // Link Google to the existing account (email is Google-verified, so safe).
      // Never downgrade a LOCAL account's provider; only fill blank profile fields.
      user = await db.user.update({
        where: { id: existing.id },
        data: {
          clerkUserId,
          emailVerified: true,
          name: existing.name ?? name,
          image: existing.image ?? image,
        },
      });
    } else {
      user = await db.user.create({
        data: {
          email,
          name,
          image,
          clerkUserId,
          authProvider: "GOOGLE",
          emailVerified: true,
          role: initialRole(email),
        },
      });
    }

    await createSession({
      sub: user.id,
      email: user.email,
      role: user.role,
      tokenVersion: user.tokenVersion,
    });

    return ok({ message: "Signed in with Google.", user: toPublicUser(user) });
  } catch (e) {
    console.error("[AUTH_GOOGLE_SYNC]", e);
    return serverError();
  }
}
