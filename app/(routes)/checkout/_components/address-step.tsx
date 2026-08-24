"use client";

import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import axios from "axios";
import { Check, Loader2, MapPin, Plus } from "lucide-react";
import { Input } from "@/components/ui/input";

/**
 * Address step of checkout. Self-contained: loads the user's saved addresses,
 * lets them pick one or enter a one-time address, and emits a normalized
 * {@link AddressSelection} upward. The server re-validates everything — this
 * only gathers intent (which address / the raw fields).
 */

export interface AddressFormValues {
  fullName: string;
  phone: string;
  country: string;
  city: string;
  area: string;
  addressLine: string;
  postalCode: string;
  isDefault: boolean;
}

export interface SavedAddress extends AddressFormValues {
  id: string;
}

export interface AddressSelection {
  addressId?: string;
  address?: AddressFormValues;
  saveAddress: boolean;
  region: { country: string; city: string } | null;
  complete: boolean;
}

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

const ADDRESSES_KEY = ["account", "addresses"] as const;

function isComplete(a: AddressFormValues): boolean {
  return Boolean(
    a.fullName.trim() &&
      a.phone.trim().length >= 7 &&
      a.country.trim() &&
      a.city.trim() &&
      a.addressLine.trim()
  );
}

export default function AddressStep({
  onChange,
}: {
  onChange: (selection: AddressSelection) => void;
}) {
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ADDRESSES_KEY,
    queryFn: async () => {
      const res = await axios.get<SavedAddress[]>("/api/account/addresses");
      return res.data;
    },
  });

  const saved = useMemo(() => data ?? [], [data]);
  const [mode, setMode] = useState<"saved" | "new">("saved");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [form, setForm] = useState<AddressFormValues>(EMPTY);
  const [saveAddress, setSaveAddress] = useState(true);

  // Auto-select the default (or first) saved address once loaded; if none, new.
  useEffect(() => {
    if (isLoading) return;
    if (saved.length > 0) {
      setMode("saved");
      setSelectedId((prev) => prev ?? (saved.find((a) => a.isDefault)?.id ?? saved[0].id));
    } else {
      setMode("new");
    }
  }, [isLoading, saved]);

  // Emit the normalized selection whenever anything relevant changes.
  useEffect(() => {
    if (mode === "saved") {
      const chosen = saved.find((a) => a.id === selectedId) || null;
      onChange({
        addressId: chosen?.id,
        saveAddress: false,
        region: chosen ? { country: chosen.country, city: chosen.city } : null,
        complete: Boolean(chosen),
      });
    } else {
      const complete = isComplete(form);
      onChange({
        address: form,
        saveAddress,
        region:
          form.country.trim() && form.city.trim()
            ? { country: form.country.trim(), city: form.city.trim() }
            : null,
        complete,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, selectedId, form, saveAddress, saved]);

  const set = (k: keyof AddressFormValues, v: string | boolean) =>
    setForm((f) => ({ ...f, [k]: v }));

  return (
    <section className="rounded-lg border border-neutral-200 bg-white p-5">
      <div className="mb-4 flex items-center gap-2">
        <MapPin className="h-5 w-5 text-neutral-700" />
        <h2 className="text-base font-semibold text-neutral-900">Shipping address</h2>
      </div>

      {isLoading ? (
        <div className="flex items-center gap-2 py-6 text-sm text-neutral-500">
          <Loader2 className="h-4 w-4 animate-spin" /> Loading your addresses…
        </div>
      ) : isError ? (
        <div className="flex items-center justify-between rounded-md bg-red-50 px-3 py-2 text-sm text-red-600">
          <span>Could not load addresses.</span>
          <button className="font-medium underline" onClick={() => refetch()}>
            Retry
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {saved.map((a) => {
            const active = mode === "saved" && selectedId === a.id;
            return (
              <button
                key={a.id}
                type="button"
                onClick={() => {
                  setMode("saved");
                  setSelectedId(a.id);
                }}
                className={`flex w-full items-start gap-3 rounded-md border p-3 text-left transition-colors ${
                  active
                    ? "border-neutral-900 ring-1 ring-neutral-900"
                    : "border-neutral-200 hover:border-neutral-300"
                }`}
              >
                <span
                  className={`mt-0.5 flex h-4 w-4 flex-shrink-0 items-center justify-center rounded-full border ${
                    active ? "border-neutral-900 bg-neutral-900" : "border-neutral-300"
                  }`}
                >
                  {active && <Check className="h-3 w-3 text-white" />}
                </span>
                <span className="text-sm">
                  <span className="font-medium text-neutral-900">{a.fullName}</span>
                  {a.isDefault && (
                    <span className="ml-2 rounded bg-neutral-100 px-1.5 py-0.5 text-[11px] text-neutral-600">
                      Default
                    </span>
                  )}
                  <span className="mt-0.5 block text-neutral-600">
                    {[a.addressLine, a.area, a.city, a.country].filter(Boolean).join(", ")}
                  </span>
                  <span className="block text-neutral-500">{a.phone}</span>
                </span>
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => setMode("new")}
            className={`flex w-full items-center gap-2 rounded-md border border-dashed p-3 text-sm transition-colors ${
              mode === "new"
                ? "border-neutral-900 text-neutral-900"
                : "border-neutral-300 text-neutral-600 hover:border-neutral-400"
            }`}
          >
            <Plus className="h-4 w-4" />
            Use a new address
          </button>

          {mode === "new" && (
            <div className="grid grid-cols-1 gap-3 rounded-md bg-neutral-50 p-4 sm:grid-cols-2">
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
                  checked={saveAddress}
                  onChange={(e) => setSaveAddress(e.target.checked)}
                  className="h-4 w-4 rounded border-neutral-300"
                />
                Save this address for later
              </label>
            </div>
          )}
        </div>
      )}
    </section>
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
