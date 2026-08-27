"use client";
import { useState } from "react";
import axios from "axios";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Loader2, ShieldAlert, RefreshCw, Pencil, Trash2, Truck, AlertCircle } from "lucide-react";
import toast from "react-hot-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import AdminHeader from "@/components/admin/ui/admin-header";
import AdminBadge from "@/components/admin/ui/admin-badge";
import { CURRENCY, formatCurrency } from "@/lib/currency";
import { normalizeNumericInput } from "@/lib/utils";

interface DeliveryRule {
  id: string;
  country: string;
  city: string | null;
  charge: number;
  isDefault: boolean;
  active: boolean;
}

const EMPTY_FORM = {
  country: "",
  city: "",
  charge: "",
  isDefault: false,
  active: true,
};

const DeliveryManager = () => {
  const queryClient = useQueryClient();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState({ ...EMPTY_FORM });
  const [error, setError] = useState<string | null>(null);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["admin-delivery"],
    queryFn: async () => {
      const { data } = await axios.get("/api/admin/delivery");
      return (data ?? []) as DeliveryRule[];
    },
  });

  const resetForm = () => {
    setForm({ ...EMPTY_FORM });
    setEditingId(null);
    setError(null);
  };

  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: ["admin-delivery"] });

  const saveMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        country: form.country.trim(),
        city: form.city.trim() || null,
        charge: Number(form.charge),
        isDefault: form.isDefault,
        active: form.active,
      };
      if (editingId) {
        await axios.patch(`/api/admin/delivery/${editingId}`, payload);
      } else {
        await axios.post("/api/admin/delivery", payload);
      }
    },
    onSuccess: () => {
      toast.success(editingId ? "Delivery rule updated" : "Delivery rule added");
      resetForm();
      invalidate();
    },
    onError: (err) => {
      const msg =
        axios.isAxiosError(err) && err.response?.data?.error
          ? err.response.data.error
          : "Something went wrong";
      toast.error(msg);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await axios.delete(`/api/admin/delivery/${id}`);
    },
    onSuccess: () => {
      toast.success("Delivery rule deleted");
      invalidate();
    },
    onError: () => toast.error("Could not delete rule"),
  });

  const startEdit = (rule: DeliveryRule) => {
    setEditingId(rule.id);
    setError(null);
    setForm({
      country: rule.country,
      city: rule.city ?? "",
      charge: String(rule.charge),
      isDefault: rule.isDefault,
      active: rule.active,
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const onSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    if (!form.country.trim()) return setError("Country is required");
    const charge = Number(form.charge);
    if (!Number.isFinite(charge) || charge < 0)
      return setError("Charge must be zero or a positive number");
    saveMutation.mutate();
  };

  const onDelete = (rule: DeliveryRule) => {
    if (
      !window.confirm(
        `Delete the delivery rule for ${rule.country}${
          rule.city ? ` / ${rule.city}` : ""
        }?`
      )
    )
      return;
    deleteMutation.mutate(rule.id);
  };

  const rules = data ?? [];

  return (
    <div className="space-y-6">
      <AdminHeader
        title="Delivery Charges"
        count={isLoading ? undefined : rules.length}
        description="Shipping fees resolved server-side at checkout: city rule → country rule → default. Only one default may exist."
      />

      {/* Add / Edit Form Card */}
      <div className="rounded-2xl border border-neutral-200/80 bg-white shadow-card overflow-hidden">
        <div className="px-6 py-4 border-b border-neutral-100 flex items-center gap-2.5">
          <Truck size={16} className="text-neutral-500" />
          <h3 className="text-sm font-extrabold uppercase tracking-wider text-neutral-700">
            {editingId ? "Edit Rule" : "Add Delivery Rule"}
          </h3>
        </div>
        <form onSubmit={onSubmit} className="p-6 grid grid-cols-1 gap-5 md:grid-cols-2">
          <div className="flex flex-col gap-y-1.5">
            <label htmlFor="country" className="text-xs font-bold uppercase tracking-wide text-neutral-600">
              Country
            </label>
            <Input
              id="country"
              value={form.country}
              placeholder="Pakistan"
              onChange={(e) => setForm({ ...form, country: e.target.value })}
              className="rounded-xl"
            />
          </div>
          <div className="flex flex-col gap-y-1.5">
            <label htmlFor="city" className="text-xs font-bold uppercase tracking-wide text-neutral-600">
              City <span className="font-normal text-neutral-400 normal-case">(optional)</span>
            </label>
            <Input
              id="city"
              value={form.city}
              placeholder="Leave blank for a country-wide rule"
              onChange={(e) => setForm({ ...form, city: e.target.value })}
              className="rounded-xl"
            />
          </div>
          <div className="flex flex-col gap-y-1.5">
            <label htmlFor="charge" className="text-xs font-bold uppercase tracking-wide text-neutral-600">
              Charge ({CURRENCY.symbol})
            </label>
            <Input
              id="charge"
              type="number"
              min={0}
              step="1"
              value={form.charge}
              placeholder="250"
              onChange={(e) => setForm({ ...form, charge: normalizeNumericInput(e.target.value) })}
              className="rounded-xl"
            />
          </div>
          <div className="flex flex-col justify-center gap-3 pt-1">
            <label className="flex cursor-pointer items-center gap-2.5 text-sm font-medium text-neutral-700 select-none">
              <input
                type="checkbox"
                checked={form.isDefault}
                onChange={(e) => setForm({ ...form, isDefault: e.target.checked })}
                className="h-4 w-4 accent-neutral-900 cursor-pointer"
              />
              Global default (fallback when no city/country rule matches)
            </label>
            <label className="flex cursor-pointer items-center gap-2.5 text-sm font-medium text-neutral-700 select-none">
              <input
                type="checkbox"
                checked={form.active}
                onChange={(e) => setForm({ ...form, active: e.target.checked })}
                className="h-4 w-4 accent-neutral-900 cursor-pointer"
              />
              Active
            </label>
          </div>

          {error && (
            <div className="md:col-span-2 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm font-semibold text-red-700">
              <AlertCircle size={15} />
              {error}
            </div>
          )}

          <div className="flex items-center gap-3 md:col-span-2">
            <Button
              type="submit"
              disabled={saveMutation.isPending}
              className="rounded-xl px-6 font-bold bg-emerald-600 hover:bg-emerald-700 text-white gap-2"
            >
              {saveMutation.isPending ? (
                <><Loader2 size={14} className="animate-spin" /> Saving…</>
              ) : editingId ? "Save Changes" : "Add Rule"}
            </Button>
            {editingId && (
              <Button
                type="button"
                variant="outline"
                onClick={resetForm}
                disabled={saveMutation.isPending}
                className="rounded-xl"
              >
                Cancel
              </Button>
            )}
          </div>
        </form>
      </div>

      {/* Rules Table */}
      {isLoading ? (
        <div className="flex items-center justify-center py-20 bg-white rounded-2xl border border-neutral-200/80 shadow-subtle">
          <Loader2 className="h-7 w-7 animate-spin text-neutral-900" />
        </div>
      ) : isError ? (
        <div className="flex flex-col items-center gap-3 py-16 rounded-2xl border border-red-200 bg-red-50/50 text-center shadow-subtle p-6">
          <ShieldAlert size={36} className="text-red-500" />
          <p className="text-sm font-semibold text-red-900">Something went wrong loading delivery rules.</p>
          <Button size="sm" variant="outline" onClick={() => refetch()} className="rounded-full gap-2">
            <RefreshCw size={14} /> Retry
          </Button>
        </div>
      ) : rules.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 px-4 rounded-2xl border border-neutral-200/80 bg-white text-center shadow-card space-y-2">
          <Truck size={36} className="text-neutral-300" />
          <p className="text-base font-bold text-neutral-900">No delivery rules yet</p>
          <p className="text-sm text-neutral-500">Add one above — start with a global default.</p>
        </div>
      ) : (
        <div className="rounded-2xl border border-neutral-200/80 bg-white shadow-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-neutral-200/80 bg-neutral-50/80 text-[11px] font-bold uppercase tracking-wider text-neutral-500">
                  <th className="py-3.5 px-5 sm:px-6">Country</th>
                  <th className="py-3.5 px-4">City</th>
                  <th className="py-3.5 px-4 text-center">Charge</th>
                  <th className="py-3.5 px-4 text-center">Default</th>
                  <th className="py-3.5 px-4 text-center">Status</th>
                  <th className="py-3.5 px-5 sm:px-6 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100 text-sm">
                {rules.map((rule) => (
                  <tr key={rule.id} className="hover:bg-neutral-50/60 transition-colors group">
                    <td className="py-4 px-5 sm:px-6 font-bold text-neutral-900">{rule.country}</td>
                    <td className="py-4 px-4 font-medium text-neutral-700">
                      {rule.city || <span className="text-neutral-400 text-xs italic">All cities</span>}
                    </td>
                    <td className="py-4 px-4 text-center font-extrabold text-neutral-900 tabular-nums">
                      {formatCurrency(rule.charge)}
                    </td>
                    <td className="py-4 px-4 text-center">
                      {rule.isDefault ? (
                        <AdminBadge variant="info">Default</AdminBadge>
                      ) : (
                        <span className="text-neutral-400 text-xs">—</span>
                      )}
                    </td>
                    <td className="py-4 px-4 text-center">
                      <AdminBadge variant={rule.active ? "success" : "neutral"}>
                        {rule.active ? "Active" : "Inactive"}
                      </AdminBadge>
                    </td>
                    <td className="py-4 px-5 sm:px-6 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => startEdit(rule)}
                          aria-label="Edit delivery rule"
                          className="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-900 hover:bg-neutral-100 transition-colors"
                        >
                          <Pencil size={15} />
                        </button>
                        <button
                          onClick={() => onDelete(rule)}
                          disabled={deleteMutation.isPending}
                          aria-label="Delete delivery rule"
                          className="p-1.5 rounded-lg text-neutral-400 hover:text-red-600 hover:bg-red-50 transition-colors disabled:opacity-50"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

export default DeliveryManager;
