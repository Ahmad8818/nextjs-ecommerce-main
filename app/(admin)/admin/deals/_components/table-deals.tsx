"use client";
import Link from "next/link";
import axios from "axios";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, ShieldAlert, RefreshCw, Pencil, Trash2, Plus, Tag } from "lucide-react";
import toast from "react-hot-toast";
import formatDate from "@/app/utils/formateDate";
import AdminHeader from "@/components/admin/ui/admin-header";
import AdminBadge from "@/components/admin/ui/admin-badge";
import { Button } from "@/components/ui/button";
import { formatCurrency } from "@/lib/currency";
import type { DealType, DealTargetType } from "@/types";

interface AdminDeal {
  id: string;
  title: string;
  type: DealType;
  value: number;
  targetType: DealTargetType;
  productIds: string[];
  categoryIds: string[];
  buyX?: number | null;
  getY?: number | null;
  startAt: string;
  endAt: string;
  active: boolean;
  usageLimit?: number | null;
  usageCount?: number | null;
}

function dealStatus(deal: AdminDeal): { label: string; variant: "success" | "info" | "warning" | "neutral" | "danger" } {
  const now = Date.now();
  const start = new Date(deal.startAt).getTime();
  const end = new Date(deal.endAt).getTime();
  if (!deal.active) return { label: "Disabled", variant: "neutral" };
  if (now < start) return { label: "Scheduled", variant: "info" };
  if (now >= end) return { label: "Expired", variant: "neutral" };
  if (deal.usageLimit != null && (deal.usageCount ?? 0) >= deal.usageLimit)
    return { label: "Used up", variant: "warning" };
  return { label: "Live", variant: "success" };
}

function dealValue(deal: AdminDeal): string {
  if (deal.type === "PERCENTAGE") return `${deal.value}% off`;
  if (deal.type === "FIXED") return `${formatCurrency(deal.value)} off`;
  return `Buy ${deal.buyX ?? "?"} get ${deal.getY ?? "?"}`;
}

function dealTarget(deal: AdminDeal): string {
  if (deal.targetType === "STORE") return "Whole store";
  if (deal.targetType === "PRODUCT") return `${deal.productIds.length} product(s)`;
  return `${deal.categoryIds.length} category(ies)`;
}

const TableDeals = () => {
  const queryClient = useQueryClient();

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["admin-deals"],
    queryFn: async () => {
      const { data } = await axios.get("/api/deals?all=true");
      return (data ?? []) as AdminDeal[];
    },
  });

  const deleteDeal = async (id: string) => {
    if (!window.confirm("Delete this deal? This cannot be undone.")) return;
    try {
      await axios.delete(`/api/deals/${id}`);
      queryClient.invalidateQueries({ queryKey: ["admin-deals"] });
      toast.success("Deal deleted");
    } catch {
      toast.error("Something went wrong");
    }
  };

  const deals = data ?? [];

  return (
    <div className="space-y-6">
      <AdminHeader
        title="Deals"
        count={isLoading ? undefined : deals.length}
        description="Discounts are applied server-side. Percentage, fixed, and Buy X Get Y promotions are enforced at checkout."
        actions={
          <Button asChild className="rounded-full font-bold gap-2">
            <Link href="/admin/deals/new">
              <Plus size={16} />
              New Deal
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
          <p className="text-sm font-semibold text-red-900">Something went wrong loading deals.</p>
          <Button size="sm" variant="outline" onClick={() => refetch()} className="rounded-full gap-2">
            <RefreshCw size={14} /> Retry
          </Button>
        </div>
      ) : deals.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 px-4 rounded-2xl border border-neutral-200/80 bg-white text-center shadow-card space-y-3">
          <Tag size={40} className="text-neutral-300" />
          <p className="text-base font-bold text-neutral-900">No deals yet</p>
          <p className="text-sm text-neutral-500">Create one to start a promotion.</p>
          <Button asChild className="mt-1 rounded-full font-bold">
            <Link href="/admin/deals/new">Create Deal</Link>
          </Button>
        </div>
      ) : (
        <div className="rounded-2xl border border-neutral-200/80 bg-white shadow-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-neutral-200/80 bg-neutral-50/80 text-[11px] font-bold uppercase tracking-wider text-neutral-500">
                  <th className="py-3.5 px-5 sm:px-6">Title</th>
                  <th className="py-3.5 px-4 text-center">Discount</th>
                  <th className="py-3.5 px-4 text-center">Applies To</th>
                  <th className="py-3.5 px-4 text-center">Window</th>
                  <th className="py-3.5 px-4 text-center">Status</th>
                  <th className="py-3.5 px-5 sm:px-6 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100 text-sm">
                {deals.map((deal) => {
                  const status = dealStatus(deal);
                  return (
                    <tr key={deal.id} className="hover:bg-neutral-50/60 transition-colors group">
                      <td className="py-4 px-5 sm:px-6">
                        <span className="font-bold text-neutral-900">{deal.title}</span>
                      </td>
                      <td className="py-4 px-4 text-center">
                        <span className="font-bold text-neutral-800 text-xs bg-neutral-100 px-2.5 py-1 rounded-full">
                          {dealValue(deal)}
                        </span>
                      </td>
                      <td className="py-4 px-4 text-center text-xs font-medium text-neutral-600">
                        {dealTarget(deal)}
                      </td>
                      <td className="py-4 px-4 text-center">
                        <span className="text-xs font-medium text-neutral-500 whitespace-nowrap">
                          {formatDate(deal.startAt)} → {formatDate(deal.endAt)}
                        </span>
                      </td>
                      <td className="py-4 px-4 text-center">
                        <AdminBadge variant={status.variant}>
                          {status.label}
                        </AdminBadge>
                      </td>
                      <td className="py-4 px-5 sm:px-6 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <Link
                            href={`/admin/deals/edit/${deal.id}`}
                            aria-label="Edit deal"
                            className="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-900 hover:bg-neutral-100 transition-colors"
                          >
                            <Pencil size={15} />
                          </Link>
                          <button
                            onClick={() => deleteDeal(deal.id)}
                            aria-label="Delete deal"
                            className="p-1.5 rounded-lg text-neutral-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

export default TableDeals;
