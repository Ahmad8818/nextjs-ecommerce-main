"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import axios from "axios";
import { blockGoogleAutoSync } from "@/lib/auth/google-sync-state";

/** Public user shape returned by /api/auth/me (sensitive fields stripped server-side). */
export type PublicUser = {
  id: string;
  email: string;
  name: string | null;
  image: string | null;
  imagePublicId: string | null;
  phone: string | null;
  authProvider: "LOCAL" | "GOOGLE";
  clerkUserId: string | null;
  emailVerified: boolean;
  role: "USER" | "ADMIN";
  createdAt: string;
  updatedAt: string;
};

export const AUTH_ME_KEY = ["auth", "me"] as const;

/**
 * Current app user, resolved from OUR session cookie via /api/auth/me.
 * This is the single client-side source of identity — never Clerk directly.
 */
export function useAuth() {
  const query = useQuery({
    queryKey: AUTH_ME_KEY,
    queryFn: async () => {
      const { data } = await axios.get("/api/auth/me");
      return (data?.user ?? null) as PublicUser | null;
    },
    staleTime: 60_000,
  });

  return {
    user: query.data ?? null,
    isLoading: query.isLoading,
    isAuthenticated: !!query.data,
    isAdmin: query.data?.role === "ADMIN",
    refetch: query.refetch,
  };
}

export function useLogout() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      blockGoogleAutoSync();
      await axios.post("/api/auth/logout");
    },
    onSuccess: () => {
      qc.setQueryData(AUTH_ME_KEY, null);
      qc.invalidateQueries({ queryKey: AUTH_ME_KEY });
    },
  });
}
