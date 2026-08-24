"use client";

import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import axios from "axios";
import toast from "react-hot-toast";
import { Loader2 } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { apiErrorMessage } from "@/lib/api-error";

export default function SecurityPage() {
  const { user } = useAuth();
  const [currentPassword, setCurrent] = useState("");
  const [newPassword, setNew] = useState("");
  const [confirmPassword, setConfirm] = useState("");

  const change = useMutation({
    mutationFn: async () => {
      await axios.post("/api/auth/change-password", {
        currentPassword,
        newPassword,
        confirmPassword,
      });
    },
    onSuccess: () => {
      toast.success("Password changed");
      setCurrent("");
      setNew("");
      setConfirm("");
    },
    onError: (err) => toast.error(apiErrorMessage(err, "Could not change password")),
  });

  const googleOnly = user?.authProvider === "GOOGLE";

  return (
    <div className="rounded-lg border border-neutral-200 bg-white p-6">
      <h2 className="text-lg font-semibold text-neutral-900">Security</h2>
      <p className="mt-1 text-sm text-neutral-500">
        Change the password used to sign in to your account.
      </p>

      {googleOnly && (
        <div className="mt-4 rounded-md bg-blue-50 px-4 py-3 text-sm text-blue-700">
          You signed up with Google. If you haven&apos;t set a password yet, use{" "}
          <a href="/forgot-password" className="font-medium underline">
            forgot password
          </a>{" "}
          to create one first.
        </div>
      )}

      <form
        className="mt-6 max-w-lg space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (newPassword.length < 8) {
            toast.error("New password must be at least 8 characters");
            return;
          }
          if (newPassword !== confirmPassword) {
            toast.error("Passwords do not match");
            return;
          }
          change.mutate();
        }}
      >
        <div>
          <label className="mb-1 block text-sm font-medium text-neutral-700">
            Current password
          </label>
          <Input
            type="password"
            value={currentPassword}
            onChange={(e) => setCurrent(e.target.value)}
            autoComplete="current-password"
          />
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium text-neutral-700">New password</label>
          <Input
            type="password"
            value={newPassword}
            onChange={(e) => setNew(e.target.value)}
            autoComplete="new-password"
          />
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium text-neutral-700">
            Confirm new password
          </label>
          <Input
            type="password"
            value={confirmPassword}
            onChange={(e) => setConfirm(e.target.value)}
            autoComplete="new-password"
          />
        </div>
        <Button type="submit" disabled={change.isPending}>
          {change.isPending ? (
            <span className="flex items-center gap-2">
              <Loader2 className="h-4 w-4 animate-spin" /> Updating…
            </span>
          ) : (
            "Change password"
          )}
        </Button>
      </form>
    </div>
  );
}
