"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import axios from "axios";
import toast from "react-hot-toast";
import { Loader2, MapPin, Pencil, Plus, Star, Trash2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { apiErrorMessage } from "@/lib/api-error";
import type {
  AddressFormValues,
  SavedAddress,
} from "@/app/(routes)/checkout/_components/address-step";

const ADDRESSES_KEY = ["account", "addresses"] as const;

const EMPTY: AddressFormValues = {
  fullName: "",
  phone: "",
  country: "Pakistan",
  city: "",
  area: "",
  addressLine: "",
  postalCode: "",
  isDefault: false,
};

export default function AddressesPage() {
  const qc = useQueryClient();
  const [editing, setEditing] = useState<null | "new" | string>(null);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ADDRESSES_KEY,
    queryFn: async () => (await axios.get<SavedAddress[]>("/api/account/addresses")).data,
  });

  const saved = data ?? [];

  const invalidate = () => qc.invalidateQueries({ queryKey: ADDRESSES_KEY });

  const setDefault = useMutation({
    mutationFn: async (id: string) => axios.patch(`/api/account/addresses/${id}`),
    onSuccess: () => {
      invalidate();
      toast.success("Default address updated");
    },
    onError: (err) => toast.error(apiErrorMessage(err, "Could not update default")),
  });

  const remove = useMutation({
    mutationFn: async (id: string) => axios.delete(`/api/account/addresses/${id}`),
    onSuccess: () => {
      invalidate();
      toast.success("Address removed");
    },
    onError: (err) => toast.error(apiErrorMessage(err, "Could not remove address")),
  });

  return (
    <div className="rounded-lg border border-neutral-200 bg-white p-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-neutral-900">Addresses</h2>
          <p className="mt-1 text-sm text-neutral-500">Manage where your orders are delivered.</p>
        </div>
        {editing === null && (
          <Button size="sm" onClick={() => setEditing("new")}>
            <Plus className="mr-1 h-4 w-4" /> Add
          </Button>
        )}
      </div>

      {editing === "new" && (
        <div className="mt-5">
          <AddressForm
            initial={EMPTY}
            submitLabel="Save address"
            onCancel={() => setEditing(null)}
            onSubmit={async (values) => {
              await axios.post("/api/account/addresses", values);
              invalidate();
              setEditing(null);
              toast.success("Address added");
            }}
          />
        </div>
      )}

      <div className="mt-5 space-y-3">
        {isLoading ? (
          <div className="flex items-center gap-2 py-6 text-sm text-neutral-500">
            <Loader2 className="h-4 w-4 animate-spin" /> Loading addresses…
          </div>
        ) : isError ? (
          <div className="flex items-center justify-between rounded-md bg-red-50 px-3 py-2 text-sm text-red-600">
            <span>Could not load addresses.</span>
            <button className="font-medium underline" onClick={() => refetch()}>
              Retry
            </button>
          </div>
        ) : saved.length === 0 && editing === null ? (
          <div className="flex flex-col items-center gap-2 rounded-md border border-dashed border-neutral-200 py-10 text-center">
            <MapPin className="h-6 w-6 text-neutral-300" />
            <p className="text-sm text-neutral-500">You have no saved addresses yet.</p>
            <Button size="sm" variant="outline" onClick={() => setEditing("new")}>
              <Plus className="mr-1 h-4 w-4" /> Add your first address
            </Button>
          </div>
        ) : (
          saved.map((a) =>
            editing === a.id ? (
              <AddressForm
                key={a.id}
                initial={a}
                submitLabel="Update address"
                onCancel={() => setEditing(null)}
                onSubmit={async (values) => {
                  await axios.put(`/api/account/addresses/${a.id}`, values);
                  invalidate();
                  setEditing(null);
                  toast.success("Address updated");
                }}
              />
            ) : (
              <div
                key={a.id}
                className="flex items-start justify-between gap-3 rounded-md border border-neutral-200 p-4"
              >
                <div className="min-w-0 text-sm">
                  <p className="font-medium text-neutral-900">
                    {a.fullName}
                    {a.isDefault && (
                      <span className="ml-2 inline-flex items-center gap-1 rounded bg-neutral-100 px-1.5 py-0.5 text-[11px] text-neutral-600">
                        <Star className="h-3 w-3" /> Default
                      </span>
                    )}
                  </p>
                  <p className="mt-0.5 text-neutral-600">
                    {[a.addressLine, a.area, a.city, a.postalCode, a.country]
                      .filter(Boolean)
                      .join(", ")}
                  </p>
                  <p className="text-neutral-500">{a.phone}</p>
                </div>
                <div className="flex flex-shrink-0 items-center gap-1">
                  {!a.isDefault && (
                    <button
                      title="Set as default"
                      onClick={() => setDefault.mutate(a.id)}
                      disabled={setDefault.isPending}
                      className="rounded p-2 text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900 disabled:opacity-50"
                    >
                      <Star className="h-4 w-4" />
                    </button>
                  )}
                  <button
                    title="Edit"
                    onClick={() => setEditing(a.id)}
                    className="rounded p-2 text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    title="Delete"
                    onClick={() => {
                      if (confirm("Remove this address?")) remove.mutate(a.id);
                    }}
                    disabled={remove.isPending}
                    className="rounded p-2 text-red-500 hover:bg-red-50 disabled:opacity-50"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            )
          )
        )}
      </div>
    </div>
  );
}

function AddressForm({
  initial,
  submitLabel,
  onSubmit,
  onCancel,
}: {
  initial: AddressFormValues;
  submitLabel: string;
  onSubmit: (values: AddressFormValues) => Promise<void>;
  onCancel: () => void;
}) {
  const [form, setForm] = useState<AddressFormValues>(initial);
  const [saving, setSaving] = useState(false);
  const set = (k: keyof AddressFormValues, v: string | boolean) =>
    setForm((f) => ({ ...f, [k]: v }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !form.fullName.trim() ||
      form.phone.trim().length < 7 ||
      !form.country.trim() ||
      !form.city.trim() ||
      !form.addressLine.trim()
    ) {
      toast.error("Fill in name, phone, country, city and address.");
      return;
    }
    setSaving(true);
    try {
      await onSubmit({
        ...form,
        fullName: form.fullName.trim(),
        phone: form.phone.trim(),
        country: form.country.trim(),
        city: form.city.trim(),
        area: form.area.trim(),
        addressLine: form.addressLine.trim(),
        postalCode: form.postalCode.trim(),
      });
    } catch (err) {
      toast.error(apiErrorMessage(err, "Could not save address"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      onSubmit={submit}
      className="grid grid-cols-1 gap-3 rounded-md border border-neutral-200 bg-neutral-50 p-4 sm:grid-cols-2"
    >
      <Field label="Full name" className="sm:col-span-2">
        <Input value={form.fullName} onChange={(e) => set("fullName", e.target.value)} />
      </Field>
      <Field label="Phone">
        <Input value={form.phone} onChange={(e) => set("phone", e.target.value)} placeholder="03xx-xxxxxxx" />
      </Field>
      <Field label="Country">
        <Input value={form.country} onChange={(e) => set("country", e.target.value)} />
      </Field>
      <Field label="City">
        <Input value={form.city} onChange={(e) => set("city", e.target.value)} />
      </Field>
      <Field label="Area (optional)">
        <Input value={form.area} onChange={(e) => set("area", e.target.value)} />
      </Field>
      <Field label="Address" className="sm:col-span-2">
        <Input
          value={form.addressLine}
          onChange={(e) => set("addressLine", e.target.value)}
          placeholder="House / street / landmark"
        />
      </Field>
      <Field label="Postal code (optional)">
        <Input value={form.postalCode} onChange={(e) => set("postalCode", e.target.value)} />
      </Field>
      <label className="flex items-center gap-2 self-end text-sm text-neutral-700">
        <input
          type="checkbox"
          checked={form.isDefault}
          onChange={(e) => set("isDefault", e.target.checked)}
          className="h-4 w-4 rounded border-neutral-300"
        />
        Set as default address
      </label>
      <div className="flex gap-2 sm:col-span-2">
        <Button type="submit" disabled={saving}>
          {saving ? (
            <span className="flex items-center gap-2">
              <Loader2 className="h-4 w-4 animate-spin" /> Saving…
            </span>
          ) : (
            submitLabel
          )}
        </Button>
        <Button type="button" variant="outline" onClick={onCancel} disabled={saving}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

function Field({
  label,
  className,
  children,
}: {
  label: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={className}>
      <label className="mb-1 block text-xs font-medium text-neutral-600">{label}</label>
      {children}
    </div>
  );
}
