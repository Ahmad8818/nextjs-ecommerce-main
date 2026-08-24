"use client";

import { useEffect, useRef } from "react";
import { useAuth as useClerkAuth } from "@clerk/nextjs";
import { useQueryClient } from "@tanstack/react-query";
import axios from "axios";
import { useAuth, AUTH_ME_KEY } from "@/hooks/use-auth";
import { GOOGLE_AUTO_SYNC_BLOCKED_KEY } from "@/lib/auth/google-sync-state";

/**
 * Bridges a Clerk (Google OAuth) session into OUR app session.
 *
 * Clerk is used ONLY as a Google identity provider. Whenever a Clerk session
 * exists but no app session does, we call /api/auth/google-sync (which reads the
 * Clerk identity server-side and issues our httpOnly JWT), then refetch /me.
 * Mounted once, globally. Renders nothing.
 */
export default function GoogleSessionBridge() {
  const { isLoaded: clerkLoaded, isSignedIn } = useClerkAuth();
  const { user, isLoading } = useAuth();
  const qc = useQueryClient();
  const syncing = useRef(false);

  useEffect(() => {
    if (!clerkLoaded || isLoading) return;
    if (window.sessionStorage.getItem(GOOGLE_AUTO_SYNC_BLOCKED_KEY)) return;
    if (isSignedIn && !user && !syncing.current) {
      syncing.current = true;
      axios
        .post("/api/auth/google-sync")
        .then(() => qc.invalidateQueries({ queryKey: AUTH_ME_KEY }))
        .catch(() => {
          /* silent — user can retry via the Google button */
        })
        .finally(() => {
          syncing.current = false;
        });
    }
  }, [clerkLoaded, isLoading, isSignedIn, user, qc]);

  return null;
}
