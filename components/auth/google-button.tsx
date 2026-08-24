"use client";

import { useAuth as useClerkAuth, useSignIn } from "@clerk/nextjs";
import { useRouter } from "next/navigation";
import { useState } from "react";
import axios from "axios";
import { Button } from "@/components/ui/button";
import { allowGoogleAutoSync } from "@/lib/auth/google-sync-state";

/**
 * "Continue with Google" — starts Clerk's Google OAuth. Clerk returns to
 * /sso-callback, then to `redirectTo`, where GoogleSessionBridge exchanges the
 * Clerk session for our app session.
 */
export default function GoogleButton({ redirectTo = "/" }: { redirectTo?: string }) {
  const { signIn, isLoaded } = useSignIn();
  const { isLoaded: clerkAuthLoaded, isSignedIn } = useClerkAuth();
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  const onClick = async () => {
    if (!isLoaded || !signIn || !clerkAuthLoaded) return;
    allowGoogleAutoSync();
    setLoading(true);
    try {
      if (isSignedIn) {
        await axios.post("/api/auth/google-sync");
        router.push(redirectTo);
        router.refresh();
        return;
      }

      await signIn.authenticateWithRedirect({
        strategy: "oauth_google",
        redirectUrl: "/sso-callback",
        redirectUrlComplete: redirectTo,
      });
    } catch {
      setLoading(false);
    }
  };

  return (
    <Button
      type="button"
      variant="outline"
      onClick={onClick}
      disabled={!isLoaded || loading}
      className="w-full flex items-center justify-center gap-2"
    >
      <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
        <path
          fill="#4285F4"
          d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.49h4.84a4.14 4.14 0 0 1-1.8 2.71v2.26h2.92c1.71-1.57 2.68-3.89 2.68-6.62z"
        />
        <path
          fill="#34A853"
          d="M9 18c2.43 0 4.47-.8 5.96-2.18l-2.92-2.26c-.81.54-1.84.86-3.04.86-2.34 0-4.32-1.58-5.03-3.7H.96v2.33A9 9 0 0 0 9 18z"
        />
        <path
          fill="#FBBC05"
          d="M3.97 10.72a5.41 5.41 0 0 1 0-3.44V4.95H.96a9 9 0 0 0 0 8.1l3.01-2.33z"
        />
        <path
          fill="#EA4335"
          d="M9 3.58c1.32 0 2.5.45 3.44 1.35l2.58-2.58C13.47.89 11.43 0 9 0A9 9 0 0 0 .96 4.95l3.01 2.33C4.68 5.16 6.66 3.58 9 3.58z"
        />
      </svg>
      Continue with Google
    </Button>
  );
}
