"use client";

import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import axios from "axios";
import toast from "react-hot-toast";
import { Loader2 } from "lucide-react";
import { useAuth, AUTH_ME_KEY } from "@/hooks/use-auth";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { apiErrorMessage } from "@/lib/api-error";

export default function ProfilePage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");

  useEffect(() => {
    if (user) {
      setName(user.name ?? "");
      setPhone(user.phone ?? "");
    }
  }, [user]);

  const save = useMutation({
    mutationFn: async () => {
      const { data } = await axios.put("/api/account/profile", {
        name: name.trim(),
        phone: phone.trim() ? phone.trim() : null,
      });
      return data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: AUTH_ME_KEY });
      toast.success("Profile updated");
    },
    onError: (err) => toast.error(apiErrorMessage(err, "Could not update profile")),
  });

  return (
    <div className="rounded-lg border border-neutral-200 bg-white p-6">
      <h2 className="text-lg font-semibold text-neutral-900">Personal information</h2>
      <p className="mt-1 text-sm text-neutral-500">
        Update the name and phone number shown on your orders.
      </p>

      <form
        className="mt-6 max-w-lg space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (!name.trim()) {
            toast.error("Name is required");
            return;
          }
          save.mutate();
        }}
      >
        <div>
          <label className="mb-1 block text-sm font-medium text-neutral-700">Email</label>
          <Input value={user?.email ?? ""} disabled className="bg-neutral-50" />
          <p className="mt-1 text-xs text-neutral-400">
            {user?.authProvider === "GOOGLE"
              ? "Managed by your Google account."
              : "Your sign-in email can't be changed here."}
          </p>
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium text-neutral-700">Full name</label>
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" />
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium text-neutral-700">Phone</label>
          <Input
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="03xx-xxxxxxx"
          />
        </div>
        <Button type="submit" disabled={save.isPending}>
          {save.isPending ? (
            <span className="flex items-center gap-2">
              <Loader2 className="h-4 w-4 animate-spin" /> Saving…
            </span>
          ) : (
            "Save changes"
          )}
        </Button>
      </form>
    </div>
  );
}
