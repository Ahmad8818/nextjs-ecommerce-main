"use client";
import AdminHeader from "@/components/admin/ui/admin-header";
import AdminBadge from "@/components/admin/ui/admin-badge";
import axios from "axios";
import Link from "next/link";
import { useMemo, useState } from "react";
import { useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { Loader2, ShieldAlert, RefreshCw, CheckCircle2, XCircle, ArrowRight } from "lucide-react";
import formatDate from "@/app/utils/formateDate";
import { Button } from "@/components/ui/button";
import { formatCurrency } from "@/lib/currency";

type ReturnStatus = "REQUESTED" | "APPROVED" | "REJECTED" | "PROCESSING" | "REFUNDED";
type OrderTransition = "RETURN_APPROVED" | "RETURN_REJECTED" | "REFUNDED";

interface ReturnRow {
  id: string;
  orderId: string;
  reason: string;
  note: string | null;
  imageUrl: string | null;
  status: ReturnStatus;
  requestedAt: string;
  order: {
    id: string;
    orderNumber: string | null;
    orderStatus: string | null;
    paymentStatus: string | null;
    totalAmount: number | null;
    currency: string | null;
    customerPhone: string | null;
  } | null;
  user: { id: string; name: string | null; email: string } | null;
}

interface ReturnsPage {
  items: ReturnRow[];
  nextCursor: string | null;
  hasMore: boolean;
}

const STATUS_TABS: { key: "" | ReturnStatus; label: string }[] = [
  { key: "", label: "All" },
  { key: "REQUESTED", label: "Requested" },
  { key: "APPROVED", label: "Approved" },
  { key: "REJECTED", label: "Rejected" },
  { key: "REFUNDED", label: "Refunded" },
];

const statusVariant: Record<ReturnStatus, "warning" | "info" | "danger" | "success" | "neutral"> = {
  REQUESTED: "warning",
  APPROVED: "info",
  REJECTED: "danger",
  PROCESSING: "neutral",
  REFUNDED: "success",
};

const ReturnsTable = () => {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<"" | ReturnStatus>("");

  const {
    data,
    isLoading,
    isError,
    refetch,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useInfiniteQuery({
    queryKey: ["admin-returns", status],
    initialPageParam: undefined as string | undefined,
    queryFn: async ({ pageParam }) => {
      const params = new URLSearchParams();
      if (pageParam) params.set("cursor", pageParam);
      if (status) params.set("status", status);
      const { data } = await axios.get(`/api/admin/returns?${params.toString()}`);
      return data as ReturnsPage;
    },
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });

  const rows = useMemo(() => data?.pages.flatMap((p) => p.items) ?? [], [data]);

  // Approve / reject / refund all flow through the order state machine.
  const actionMutation = useMutation({
    mutationFn: async ({
      orderId,
      transition,
      message,
    }: {
      orderId: string;
      transition: OrderTransition;
      message?: string;
    }) => {
      await axios.patch(`/api/admin/orders/${orderId}`, {
        status: transition,
        message,
      });
    },
    onSuccess: () => {
      toast.success("Return updated");
      queryClient.invalidateQueries({ queryKey: ["admin-returns"] });
    },
    onError: (err) => {
      const msg =
        axios.isAxiosError(err) && err.response?.data?.error
          ? err.response.data.error
          : "Something went wrong";
      toast.error(msg);
    },
  });

  const act = (row: ReturnRow, transition: OrderTransition, verb: string) => {
    if (!row.order?.id) return toast.error("This return has no linked order.");
    if (!window.confirm(`${verb} the return for ${row.order.orderNumber ?? "this order"}?`)) {
      return;
    }
    actionMutation.mutate({ orderId: row.order.id, transition });
  };

  return (
    <div className="space-y-6">
      <AdminHeader
        title="Returns"
        description="Review return requests. Approve, reject or refund — each decision updates the order and the customer's tracking timeline."
        count={rows.length}
      />

      {/* Status filter tabs */}
      <div className="rounded-2xl border border-neutral-200/80 bg-white p-3 shadow-card">
        <div className="flex items-center gap-1.5 flex-wrap">
          {STATUS_TABS.map((t) => (
            <button
              key={t.key || "all"}
              onClick={() => setStatus(t.key)}
              className={`rounded-xl px-4 py-1.5 text-xs font-bold transition-all ${
                status === t.key
                  ? "bg-neutral-900 text-white shadow-sm"
                  : "text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-20 bg-white rounded-2xl border border-neutral-200/80 shadow-subtle">
          <Loader2 className="h-7 w-7 animate-spin text-neutral-900" />
        </div>
      ) : isError ? (
        <div className="flex flex-col items-center gap-3 py-16 rounded-2xl border border-red-200 bg-red-50/50 text-center shadow-subtle p-6">
          <ShieldAlert size={36} className="text-red-500" />
          <p className="text-sm font-semibold text-red-900">Something went wrong loading returns.</p>
          <Button size="sm" variant="outline" onClick={() => refetch()} className="rounded-full gap-2">
            <RefreshCw size={14} />
            <span>Retry</span>
          </Button>
        </div>
      ) : rows.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 px-4 rounded-2xl border border-neutral-200/80 bg-white text-center shadow-card space-y-2">
          <p className="text-base font-bold text-neutral-900">No return requests</p>
          <p className="text-sm text-neutral-500">
            {status ? "No returns match the selected status filter." : "No customer return requests have been submitted yet."}
          </p>
        </div>
      ) : (
        <div className="rounded-2xl border border-neutral-200/80 bg-white shadow-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-neutral-200/80 bg-neutral-50/80 text-[11px] font-bold uppercase tracking-wider text-neutral-500">
                  <th className="py-3.5 px-4 sm:px-6">Order</th>
                  <th className="py-3.5 px-4 sm:px-6">Customer</th>
                  <th className="py-3.5 px-4">Reason</th>
                  <th className="py-3.5 px-4 text-center">Requested</th>
                  <th className="py-3.5 px-4 text-center">Status</th>
                  <th className="py-3.5 px-4 sm:px-6 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100 text-sm">
                {rows.map((row) => (
                  <tr key={row.id} className="hover:bg-neutral-50/60 transition-colors group">
                    <td className="py-4 px-4 sm:px-6">
                      {row.order?.id ? (
                        <Link
                          href={`/admin/returns/${row.id}`}
                          className="inline-flex items-center gap-1 font-extrabold text-sky-700 hover:text-sky-900 hover:underline transition-colors group/link"
                        >
                          {row.order.orderNumber ?? "View order"}
                          <ArrowRight size={12} className="opacity-0 group-hover/link:opacity-100 transition-opacity" />
                        </Link>
                      ) : (
                        <span className="text-neutral-400">—</span>
                      )}
                      {row.order?.totalAmount != null && (
                        <p className="text-xs font-semibold text-neutral-500 mt-0.5">
                          {formatCurrency(row.order.totalAmount)}
                        </p>
                      )}
                    </td>
                    <td className="py-4 px-4 sm:px-6">
                      <span className="block font-bold text-neutral-900">{row.user?.name || "—"}</span>
                      <span className="block text-xs font-medium text-neutral-500">{row.user?.email}</span>
                      <span className="block text-xs font-medium text-neutral-500">
                        {row.order?.customerPhone || "No phone number"}
                      </span>
                    </td>
                    <td className="py-4 px-4 max-w-[280px]">
                      <p className="text-sm font-medium text-neutral-800 whitespace-pre-wrap leading-relaxed line-clamp-3">
                        {row.reason}
                      </p>
                      {row.note && (
                        <p className="mt-1 text-xs text-neutral-500 whitespace-pre-wrap line-clamp-2">
                          {row.note}
                        </p>
                      )}
                    </td>
                    <td className="py-4 px-4 text-center text-xs font-medium text-neutral-500 whitespace-nowrap">
                      {formatDate(row.requestedAt)}
                    </td>
                    <td className="py-4 px-4 text-center">
                      <AdminBadge variant={statusVariant[row.status]}>
                        {row.status}
                      </AdminBadge>
                    </td>
                    <td className="py-4 px-4 sm:px-6 text-right">
                      <div className="flex items-center justify-end gap-2">
                        {row.status === "REQUESTED" && (
                          <>
                            <Button
                              size="sm"
                              disabled={actionMutation.isPending}
                              onClick={() => act(row, "RETURN_APPROVED", "Approve")}
                              className="rounded-xl gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white"
                            >
                              <CheckCircle2 size={14} />
                              Approve
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={actionMutation.isPending}
                              onClick={() => act(row, "RETURN_REJECTED", "Reject")}
                              className="rounded-xl gap-1.5 border-red-200 text-red-700 hover:bg-red-50"
                            >
                              <XCircle size={14} />
                              Reject
                            </Button>
                          </>
                        )}
                        {row.status === "APPROVED" && (
                          <Button
                            size="sm"
                            disabled={actionMutation.isPending}
                            onClick={() => act(row, "REFUNDED", "Mark refunded for")}
                            className="rounded-xl font-bold"
                          >
                            Mark Refunded
                          </Button>
                        )}
                        {(row.status === "REJECTED" ||
                          row.status === "REFUNDED" ||
                          row.status === "PROCESSING") && (
                          <span className="text-xs font-medium text-neutral-400 italic">No action</span>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {hasNextPage && (
        <div className="flex justify-center pt-2">
          <Button
            size="lg"
            onClick={() => fetchNextPage()}
            disabled={isFetchingNextPage}
            className="rounded-full gap-2 px-8 font-bold shadow-md"
          >
            {isFetchingNextPage ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <span>Load More Returns</span>
            )}
          </Button>
        </div>
      )}
    </div>
  );
};

export default ReturnsTable;
