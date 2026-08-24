"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import axios from "axios";
import toast from "react-hot-toast";
import { useQueryClient } from "@tanstack/react-query";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import AuthShell from "@/components/auth/auth-shell";
import { AUTH_ME_KEY } from "@/hooks/use-auth";
import { apiErrorMessage } from "@/lib/api-error";

export default function VerifyForm() {
  const router = useRouter();
  const params = useSearchParams();
  const qc = useQueryClient();
  const email = params.get("email") || "";

  const [otp, setOtp] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setInterval(() => setCooldown((c) => (c <= 1 ? 0 : c - 1)), 1000);
    return () => clearInterval(t);
  }, [cooldown]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const { data } = await axios.post("/api/auth/verify-otp", { email, otp });
      qc.setQueryData(AUTH_ME_KEY, data.user);
      toast.success("Email verified");
      router.push("/");
      router.refresh();
    } catch (err) {
      setError(apiErrorMessage(err, "Invalid or expired code"));
    } finally {
      setLoading(false);
    }
  };

  const resend = async () => {
    if (cooldown > 0) return;
    try {
      await axios.post("/api/auth/resend-otp", { email });
      toast.success("A new code has been sent");
      setCooldown(60);
    } catch (err) {
      toast.error(apiErrorMessage(err, "Could not resend code"));
    }
  };

  if (!email) {
    return (
      <AuthShell title="Verify your email" subtitle="We couldn't determine which email to verify.">
        <Link href="/signup" className="font-medium text-neutral-900 underline">
          Go back to sign up
        </Link>
      </AuthShell>
    );
  }

  return (
    <AuthShell title="Verify your email" subtitle={`Enter the 6-digit code sent to ${email}`}>
      <form onSubmit={submit} className="space-y-4">
        {error && (
          <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-600">{error}</p>
        )}
        <Input
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          required
          value={otp}
          onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
          placeholder="000000"
          className="text-center tracking-[0.5em] text-lg"
        />
        <Button type="submit" disabled={loading || otp.length !== 6} className="w-full">
          {loading ? "Verifying…" : "Verify email"}
        </Button>
      </form>
      <div className="mt-4 text-center text-sm text-neutral-600">
        Didn&apos;t get the code?{" "}
        <button
          type="button"
          onClick={resend}
          disabled={cooldown > 0}
          className="font-medium text-neutral-900 underline disabled:opacity-50 disabled:no-underline"
        >
          {cooldown > 0 ? `Resend in ${cooldown}s` : "Resend code"}
        </button>
      </div>
    </AuthShell>
  );
}
