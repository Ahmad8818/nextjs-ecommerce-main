import { ok, serverError } from "@/lib/api-response";
import { destroySession } from "@/lib/auth/session";

export async function POST() {
  try {
    destroySession();
    return ok({ message: "Signed out." });
  } catch (e) {
    console.error("[AUTH_LOGOUT]", e);
    return serverError();
  }
}
