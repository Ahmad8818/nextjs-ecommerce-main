"use client";
import axios from "axios";
import Link from "next/link";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Loader2, ShieldAlert, RefreshCw, Pencil, Trash2, Plus, ChevronUp, ChevronDown, CreditCard } from "lucide-react";
import toast from "react-hot-toast";
import AdminHeader from "@/components/admin/ui/admin-header";
import AdminBadge from "@/components/admin/ui/admin-badge";
import { Button } from "@/components/ui/button";

interface AdminPaymentMethod {
  id: string;
  name: string;
  type: "COD" | "JAZZCASH" | "EASYPAISA" | "BANK_TRANSFER";
  logoUrl: string | null;
  qrUrl: string | null;
  accountTitle: string | null;
  accountNumber: string | null;
  instructions: string | null;
  sortOrder: number;
  enabled: boolean;
}

const TYPE_LABEL: Record<AdminPaymentMethod["type"], string> = {
  COD: "Cash on Delivery",
  JAZZCASH: "JazzCash",
  EASYPAISA: "Easypaisa",
  BANK_TRANSFER: "Bank Transfer",
};

const PaymentMethodsManager = () => {
  const queryClient = useQueryClient();

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["admin-payment-methods"],
    queryFn: async () => {
      const { data } = await axios.get("/api/admin/payment-methods");
      return (data ?? []) as AdminPaymentMethod[];
    },
  });

  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: ["admin-payment-methods"] });

  const toggleMutation = useMutation({
    mutationFn: async (m: AdminPaymentMethod) => {
      await axios.patch(`/api/admin/payment-methods/${m.id}`, {
        enabled: !m.enabled,
      });
    },
    onSuccess: () => invalidate(),
    onError: () => toast.error("Could not update status"),
  });

  const reorderMutation = useMutation({
    mutationFn: async (orderedIds: string[]) => {
      await axios.post("/api/admin/payment-methods/reorder", { orderedIds });
    },
    onSuccess: () => invalidate(),
    onError: () => toast.error("Could not reorder"),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await axios.delete(`/api/admin/payment-methods/${id}`);
    },
    onSuccess: () => {
      toast.success("Payment method deleted");
      invalidate();
    },
    onError: () => toast.error("Could not delete method"),
  });

  const methods = data ?? [];

  const move = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= methods.length) return;
    const ids = methods.map((m) => m.id);
    [ids[index], ids[target]] = [ids[target], ids[index]];
    reorderMutation.mutate(ids);
  };

  const onDelete = (m: AdminPaymentMethod) => {
    if (
      !window.confirm(
        `Delete "${m.name}"? Existing orders keep their saved payment info. Disabling instead just hides it at checkout.`
      )
    )
      return;
    deleteMutation.mutate(m.id);
  };

  return (
    <div className="space-y-6">
      <AdminHeader
        title="Payment Methods"
        count={isLoading ? undefined : methods.length}
        description="Only enabled methods appear at checkout. Reorder to control display order. Gateway credentials are never exposed to customers."
        actions={
          <Button asChild className="rounded-full font-bold gap-2">
            <Link href="/admin/payment-methods/new">
              <Plus size={16} />
              Add Method
            </Link>
          </Button>
        }
      />

      {isLoading ? (
        <div className="flex items-center justify-center py-20 bg-white rounded-2xl border border-neutral-200/80 shadow-subtle">
          <Loader2 className="h-7 w-7 animate-spin text-neutral-900" />
        </div>
      ) : isError ? (
        <div className="flex flex-col items-center gap-3 py-16 rounded-2xl border border-red-200 bg-red-50/50 text-center shadow-subtle p-6">
          <ShieldAlert size={36} className="text-red-500" />
          <p className="text-sm font-semibold text-red-900">Something went wrong loading payment methods.</p>
          <Button size="sm" variant="outline" onClick={() => refetch()} className="rounded-full gap-2">
            <RefreshCw size={14} /> Retry
          </Button>
        </div>
      ) : methods.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 px-4 rounded-2xl border border-neutral-200/80 bg-white text-center shadow-card space-y-3">
          <CreditCard size={40} className="text-neutral-300" />
          <p className="text-base font-bold text-neutral-900">No payment methods yet</p>
          <p className="text-sm text-neutral-500">Add Cash on Delivery, JazzCash, Easypaisa or Bank Transfer.</p>
          <Button asChild className="mt-1 rounded-full font-bold">
            <Link href="/admin/payment-methods/new">Add Method</Link>
          </Button>
        </div>
      ) : (
        <div className="rounded-2xl border border-neutral-200/80 bg-white shadow-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-neutral-200/80 bg-neutral-50/80 text-[11px] font-bold uppercase tracking-wider text-neutral-500">
                  <th className="py-3.5 px-5 sm:px-6">Method</th>
                  <th className="py-3.5 px-4">Type</th>
                  <th className="py-3.5 px-4">Account</th>
                  <th className="py-3.5 px-4 text-center">Status</th>
                  <th className="py-3.5 px-4 text-center">Order</th>
                  <th className="py-3.5 px-5 sm:px-6 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100 text-sm">
                {methods.map((m, index) => (
                  <tr key={m.id} className="hover:bg-neutral-50/60 transition-colors group">
                    <td className="py-4 px-5 sm:px-6">
                      <div className="flex items-center gap-3">
                        {m.logoUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={m.logoUrl}
                            alt={m.name}
                            className="h-9 w-9 rounded-xl object-contain border border-neutral-200 bg-white"
                          />
                        ) : (
                          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-neutral-100 text-sm font-bold text-neutral-500 border border-neutral-200">
                            {m.name.charAt(0).toUpperCase()}
                          </span>
                        )}
                        <span className="font-bold text-neutral-900">{m.name}</span>
                      </div>
                    </td>
                    <td className="py-4 px-4">
                      <span className="text-xs font-semibold text-neutral-600 bg-neutral-100 px-2.5 py-1 rounded-full">
                        {TYPE_LABEL[m.type]}
                      </span>
                    </td>
                    <td className="py-4 px-4">
                      {m.type === "COD" ? (
                        <span className="text-xs text-neutral-400 italic">Pay cash on delivery</span>
                      ) : m.accountTitle || m.accountNumber ? (
                        <div className="text-xs text-neutral-600 space-y-0.5">
                          {m.accountTitle && <div className="font-semibold">{m.accountTitle}</div>}
                          {m.accountNumber && (
                            <div className="font-mono text-neutral-500">{m.accountNumber}</div>
                          )}
                        </div>
                      ) : (
                        <span className="text-neutral-400">—</span>
                      )}
                    </td>
                    <td className="py-4 px-4 text-center">
                      <button
                        onClick={() => toggleMutation.mutate(m)}
                        disabled={toggleMutation.isPending}
                        aria-label={m.enabled ? "Disable method" : "Enable method"}
                      >
                        <AdminBadge variant={m.enabled ? "success" : "neutral"}>
                          {m.enabled ? "Enabled" : "Disabled"}
                        </AdminBadge>
                      </button>
                    </td>
                    <td className="py-4 px-4 text-center">
                      <div className="flex items-center justify-center gap-0.5">
                        <button
                          onClick={() => move(index, -1)}
                          disabled={index === 0 || reorderMutation.isPending}
                          aria-label="Move up"
                          className="p-1 rounded-lg text-neutral-400 hover:text-neutral-900 hover:bg-neutral-100 transition-colors disabled:opacity-30"
                        >
                          <ChevronUp size={16} />
                        </button>
                        <button
                          onClick={() => move(index, 1)}
                          disabled={index === methods.length - 1 || reorderMutation.isPending}
                          aria-label="Move down"
                          className="p-1 rounded-lg text-neutral-400 hover:text-neutral-900 hover:bg-neutral-100 transition-colors disabled:opacity-30"
                        >
                          <ChevronDown size={16} />
                        </button>
                      </div>
                    </td>
                    <td className="py-4 px-5 sm:px-6 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <Link
                          href={`/admin/payment-methods/edit/${m.id}`}
                          aria-label="Edit method"
                          className="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-900 hover:bg-neutral-100 transition-colors"
                        >
                          <Pencil size={15} />
                        </Link>
                        <button
                          onClick={() => onDelete(m)}
                          disabled={deleteMutation.isPending}
                          aria-label="Delete method"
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

export default PaymentMethodsManager;
