"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import axios from "axios";
import toast from "react-hot-toast";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import AuthShell from "@/components/auth/auth-shell";
import { apiErrorMessage } from "@/lib/api-error";

export default function ResetForm() {
  const router = useRouter();
  const params = useSearchParams();
  const email = params.get("email") || "";

  const [otp, setOtp] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (newPassword !== confirm) {
      setError("Passwords do not match");
      return;
    }
    setLoading(true);
    try {
      await axios.post("/api/auth/reset-password", { email, otp, newPassword });
      toast.success("Password updated. Please sign in.");
      router.push("/login");
    } catch (err) {
      setError(apiErrorMessage(err, "Unable to reset password"));
    } finally {
      setLoading(false);
    }
  };

  if (!email) {
    return (
      <AuthShell title="Reset password" subtitle="We couldn't determine which account to reset.">
        <Link href="/forgot-password" className="font-medium text-neutral-900 underline">
          Request a new reset code
        </Link>
      </AuthShell>
    );
  }

  return (
    <AuthShell title="Reset password" subtitle={`Enter the code sent to ${email} and a new password`}>
      <form onSubmit={submit} className="space-y-4">
        {error && (
          <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-600">{error}</p>
        )}
        <div>
          <label className="block text-sm font-medium text-neutral-700 mb-1">
            6-digit code
          </label>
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
        </div>
        <div>
          <label className="block text-sm font-medium text-neutral-700 mb-1">New password</label>
          <Input
            type="password"
            autoComplete="new-password"
            required
            minLength={8}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="At least 8 characters"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-neutral-700 mb-1">
            Confirm new password
          </label>
          <Input
            type="password"
            autoComplete="new-password"
            required
            minLength={8}
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            placeholder="Re-enter password"
          />
        </div>
        <Button type="submit" disabled={loading || otp.length !== 6} className="w-full">
          {loading ? "Updating…" : "Update password"}
        </Button>
      </form>
      <div className="mt-4 text-center text-sm text-neutral-600">
        <Link href="/forgot-password" className="hover:underline">
          Didn&apos;t get a code? Request again
        </Link>
      </div>
    </AuthShell>
  );
}
