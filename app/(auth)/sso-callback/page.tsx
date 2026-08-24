"use client";

import { AuthenticateWithRedirectCallback } from "@clerk/nextjs";

/**
 * Landing route for Clerk's Google OAuth redirect. Clerk finalizes the OAuth
 * handshake here, then forwards to `redirectUrlComplete`, where
 * GoogleSessionBridge exchanges the Clerk session for our app session.
 */
export default function SsoCallbackPage() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3">
      <div className="h-8 w-8 animate-spin rounded-full border-2 border-neutral-300 border-t-neutral-900" />
      <p className="text-sm text-neutral-500">Signing you in…</p>
      <AuthenticateWithRedirectCallback />
    </div>
  );
}
