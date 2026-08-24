import { ok, serverError } from "@/lib/api-response";
import { getCurrentUser } from "@/lib/authz";
import { toPublicUser } from "@/lib/services/auth-service";

// Reads the session cookie on every request — never statically rendered or cached.
export const dynamic = "force-dynamic";

/** Returns the currently authenticated user (or null). Used to hydrate the client. */
export async function GET() {
  try {
    const user = await getCurrentUser();
    return ok({ user: user ? toPublicUser(user) : null });
  } catch (e) {
    console.error("[AUTH_ME]", e);
    return serverError();
  }
}
