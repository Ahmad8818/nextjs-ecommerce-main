"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useInfiniteQuery } from "@tanstack/react-query";
import axios from "axios";
import { Loader2, Search, Filter, ShieldAlert, ArrowRight, RefreshCw } from "lucide-react";
import formatDate from "@/app/utils/formateDate";
import { formatCurrency } from "@/lib/currency";
import StatusBadge from "@/components/orders/status-badge";
import { statusLabel } from "@/components/orders/types";
import { ORDER_STATUSES, PAYMENT_STATUSES } from "@/lib/validations/admin";
import AdminHeader from "@/components/admin/ui/admin-header";
import AdminBadge from "@/components/admin/ui/admin-badge";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

const PAGE_SIZE = 20;

interface AdminOrderRow {
  id: string;
  orderNumber: string | null;
  customerName: string | null;
  customerEmail: string | null;
  totalAmount: number | null;
  currency: string | null;
  orderStatus: string | null;
  paymentStatus: string | null;
  paymentMethodType: string | null;
  createdAt: string;
  orderItems: { id: string; productName: string }[];
  payment: { status: string } | null;
}

interface OrdersPage {
  items: AdminOrderRow[];
  nextCursor: string | null;
  hasMore: boolean;
}

const paymentTone: Record<string, "success" | "warning" | "danger" | "neutral" | "info"> = {
  PENDING: "warning",
  SUBMITTED: "info",
  VERIFIED: "success",
  PAID: "success",
  REJECTED: "danger",
  FAILED: "danger",
  REFUNDED: "neutral",
};

export default function TableOrders() {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [debouncedQ, setDebouncedQ] = useState("");
  const [status, setStatus] = useState("");
  const [paymentStatus, setPaymentStatus] = useState("");

  // Debounce the free-text search (no request per keystroke).
  useEffect(() => {
    const t = setTimeout(() => setDebouncedQ(search.trim()), 350);
    return () => clearTimeout(t);
  }, [search]);

  const {
    data,
    isLoading,
    isError,
    refetch,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useInfiniteQuery({
    queryKey: ["admin-orders", { q: debouncedQ, status, paymentStatus }],
    initialPageParam: undefined as string | undefined,
    queryFn: async ({ pageParam }) => {
      const params = new URLSearchParams({ limit: String(PAGE_SIZE) });
      if (pageParam) params.set("cursor", pageParam);
      if (debouncedQ) params.set("q", debouncedQ);
      if (status) params.set("status", status);
      if (paymentStatus) params.set("paymentStatus", paymentStatus);
      const { data } = await axios.get<OrdersPage>(
        `/api/admin/orders?${params.toString()}`
      );
      return data;
    },
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });

  const orders = useMemo(
    () => data?.pages.flatMap((p) => p.items) ?? [],
    [data]
  );
  const hasFilters = Boolean(debouncedQ || status || paymentStatus);

  return (
    <div className="space-y-6">
      <AdminHeader
        title="Orders"
        count={orders.length}
        description="Verify payments, advance fulfilment states, and track customer orders"
      />

      {/* Filter toolbar */}
      <div className="rounded-2xl border border-neutral-200/80 bg-white p-4 shadow-card space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[240px]">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search order #, customer name, email..."
              className="pl-10 text-xs sm:text-sm"
            />
          </div>

          <div className="flex items-center gap-2.5">
            <div className="flex items-center gap-1.5 text-xs text-neutral-500 font-semibold">
              <Filter size={14} />
              <span>Filters:</span>
            </div>

            <select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="h-10 rounded-xl border border-neutral-200/80 bg-neutral-50 px-3 text-xs font-semibold text-neutral-700 outline-none focus:border-neutral-900 focus:bg-white transition-colors"
            >
              <option value="">All Order Statuses</option>
              {ORDER_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {statusLabel(s)}
                </option>
              ))}
            </select>

            <select
              value={paymentStatus}
              onChange={(e) => setPaymentStatus(e.target.value)}
              className="h-10 rounded-xl border border-neutral-200/80 bg-neutral-50 px-3 text-xs font-semibold text-neutral-700 outline-none focus:border-neutral-900 focus:bg-white transition-colors"
            >
              <option value="">All Payment States</option>
              {PAYMENT_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {statusLabel(s)}
                </option>
              ))}
            </select>

            {hasFilters && (
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  setSearch("");
                  setStatus("");
                  setPaymentStatus("");
                }}
                className="text-xs font-bold text-neutral-500 hover:text-neutral-900"
              >
                Clear Filters
              </Button>
            )}
          </div>
        </div>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-20 bg-white rounded-2xl border border-neutral-200/80 shadow-subtle">
          <Loader2 className="h-7 w-7 animate-spin text-neutral-900" />
        </div>
      ) : isError ? (
        <div className="flex flex-col items-center gap-3 py-16 rounded-2xl border border-red-200 bg-red-50/50 p-6 text-center text-red-900 shadow-subtle">
          <ShieldAlert size={36} className="text-red-500" />
          <p className="text-sm font-semibold">Something went wrong loading the orders list.</p>
          <Button size="sm" variant="outline" onClick={() => refetch()} className="rounded-full gap-2">
            <RefreshCw size={14} />
            <span>Retry</span>
          </Button>
        </div>
      ) : orders.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 px-4 rounded-2xl border border-neutral-200/80 bg-white text-center shadow-card space-y-2">
          <p className="text-base font-bold text-neutral-900">No orders found</p>
          <p className="text-sm text-neutral-500 max-w-sm">
            {hasFilters
              ? "No orders match your active search or status filters."
              : "No customer orders have been placed yet."}
          </p>
        </div>
      ) : (
        <div className="rounded-2xl border border-neutral-200/80 bg-white shadow-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-neutral-200/80 bg-neutral-50/80 text-[11px] font-bold uppercase tracking-wider text-neutral-500">
                  <th className="py-3.5 px-4 sm:px-6">Order #</th>
                  <th className="py-3.5 px-4 sm:px-6">Customer</th>
                  <th className="py-3.5 px-4 text-center">Items</th>
                  <th className="py-3.5 px-4 text-center">Payment State</th>
                  <th className="py-3.5 px-4 text-center">Order Status</th>
                  <th className="py-3.5 px-4 text-right">Total Amount</th>
                  <th className="py-3.5 px-4 sm:px-6 text-center">Date</th>
                  <th className="py-3.5 px-4 text-right"><span className="sr-only">Action</span></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100 text-sm">
                {orders.map((o) => (
                  <tr
                    key={o.id}
                    onClick={() => router.push(`/admin/orders/${o.id}`)}
                    className="hover:bg-neutral-50/80 transition-colors cursor-pointer group"
                  >
                    <td className="py-4 px-4 sm:px-6 font-extrabold text-neutral-900">
                      {o.orderNumber ?? o.id.slice(-8)}
                    </td>
                    <td className="py-4 px-4 sm:px-6">
                      <span className="block font-bold text-neutral-900">
                        {o.customerName ?? "Guest"}
                      </span>
                      <span className="block text-xs font-medium text-neutral-500">
                        {o.customerEmail ?? ""}
                      </span>
                    </td>
                    <td className="py-4 px-4 text-center font-bold text-neutral-700">
                      {o.orderItems?.length ?? 0}
                    </td>
                    <td className="py-4 px-4 text-center">
                      <AdminBadge variant={paymentTone[o.paymentStatus ?? "PENDING"] ?? "neutral"}>
                        {statusLabel(o.paymentStatus ?? "PENDING")}
                      </AdminBadge>
                    </td>
                    <td className="py-4 px-4 text-center">
                      <StatusBadge status={o.orderStatus} />
                    </td>
                    <td className="py-4 px-4 text-right font-extrabold text-neutral-900">
                      {o.totalAmount != null ? formatCurrency(o.totalAmount) : "—"}
                    </td>
                    <td className="py-4 px-4 sm:px-6 text-center text-xs font-medium text-neutral-500 whitespace-nowrap">
                      {formatDate(o.createdAt)}
                    </td>
                    <td className="py-4 px-4 text-right">
                      <div className="p-1.5 rounded-full text-neutral-400 group-hover:text-neutral-900 group-hover:bg-neutral-100 transition-colors inline-block">
                        <ArrowRight size={16} />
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
              <span>Load More Orders</span>
            )}
          </Button>
        </div>
      )}
    </div>
  );
}

