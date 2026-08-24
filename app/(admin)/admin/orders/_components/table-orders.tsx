"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useInfiniteQuery } from "@tanstack/react-query";
import axios from "axios";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import Paper from "@mui/material/Paper";
import { Loader2, Search } from "lucide-react";
import Spinner from "@/components/Spinner";
import formatDate from "@/app/utils/formateDate";
import TitleHeader from "@/app/(admin)/_components/title-header";
import { formatCurrency } from "@/lib/currency";
import StatusBadge from "@/components/orders/status-badge";
import { statusLabel } from "@/components/orders/types";
import { ORDER_STATUSES, PAYMENT_STATUSES } from "@/lib/validations/admin";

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

const paymentTone: Record<string, string> = {
  PENDING: "bg-amber-100 text-amber-700",
  SUBMITTED: "bg-blue-100 text-blue-700",
  VERIFIED: "bg-emerald-100 text-emerald-700",
  PAID: "bg-emerald-100 text-emerald-700",
  REJECTED: "bg-red-100 text-red-700",
  FAILED: "bg-red-100 text-red-700",
  REFUNDED: "bg-neutral-200 text-neutral-600",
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
    <>
      <TitleHeader
        title="Orders"
        count={orders.length}
        description="Verify payments, advance fulfilment and track every order"
      />

      {/* Filter toolbar */}
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search order #, name, email, phone…"
            className="w-full rounded-md border border-neutral-300 py-2 pl-9 pr-3 text-sm outline-none focus:border-neutral-500"
          />
        </div>
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="rounded-md border border-neutral-300 px-3 py-2 text-sm outline-none focus:border-neutral-500"
        >
          <option value="">All statuses</option>
          {ORDER_STATUSES.map((s) => (
            <option key={s} value={s}>
              {statusLabel(s)}
            </option>
          ))}
        </select>
        <select
          value={paymentStatus}
          onChange={(e) => setPaymentStatus(e.target.value)}
          className="rounded-md border border-neutral-300 px-3 py-2 text-sm outline-none focus:border-neutral-500"
        >
          <option value="">All payments</option>
          {PAYMENT_STATUSES.map((s) => (
            <option key={s} value={s}>
              {statusLabel(s)}
            </option>
          ))}
        </select>
        {hasFilters && (
          <button
            onClick={() => {
              setSearch("");
              setStatus("");
              setPaymentStatus("");
            }}
            className="rounded-md px-3 py-2 text-sm text-neutral-600 underline"
          >
            Clear
          </button>
        )}
      </div>

      {isLoading ? (
        <Spinner />
      ) : isError ? (
        <div className="flex flex-col items-center gap-3 py-10">
          <p>Something went wrong loading orders.</p>
          <button
            onClick={() => refetch()}
            className="rounded-md bg-neutral-800 px-4 py-2 text-white"
          >
            Retry
          </button>
        </div>
      ) : orders.length === 0 ? (
        <p className="py-10 text-center text-neutral-500">
          {hasFilters
            ? "No orders match these filters."
            : "No orders yet. Orders placed by customers will appear here."}
        </p>
      ) : (
        <TableContainer component={Paper}>
          <Table sx={{ minWidth: 720 }} aria-label="orders table">
            <TableHead>
              <TableRow>
                <TableCell>
                  <p className="text-gray-700">Order #</p>
                </TableCell>
                <TableCell>
                  <p className="text-gray-700">Customer</p>
                </TableCell>
                <TableCell align="center">
                  <p className="text-gray-700">Items</p>
                </TableCell>
                <TableCell align="center">
                  <p className="text-gray-700">Payment</p>
                </TableCell>
                <TableCell align="center">
                  <p className="text-gray-700">Status</p>
                </TableCell>
                <TableCell align="right">
                  <p className="text-gray-700">Total</p>
                </TableCell>
                <TableCell align="center">
                  <p className="text-gray-700">Date</p>
                </TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {orders.map((o) => (
                <TableRow
                  key={o.id}
                  hover
                  onClick={() => router.push(`/admin/orders/${o.id}`)}
                  sx={{
                    cursor: "pointer",
                    "&:last-child td, &:last-child th": { border: 0 },
                  }}
                >
                  <TableCell component="th" scope="row">
                    <Link
                      href={`/admin/orders/${o.id}`}
                      className="font-medium text-neutral-900 hover:underline"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {o.orderNumber ?? o.id.slice(-8)}
                    </Link>
                  </TableCell>
                  <TableCell align="left">
                    <span className="block text-sm text-neutral-900">
                      {o.customerName ?? "—"}
                    </span>
                    <span className="block text-xs text-neutral-500">
                      {o.customerEmail ?? ""}
                    </span>
                  </TableCell>
                  <TableCell align="center">{o.orderItems?.length ?? 0}</TableCell>
                  <TableCell align="center">
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                        paymentTone[o.paymentStatus ?? "PENDING"] ??
                        "bg-neutral-100 text-neutral-600"
                      }`}
                    >
                      {statusLabel(o.paymentStatus ?? "PENDING")}
                    </span>
                  </TableCell>
                  <TableCell align="center">
                    <StatusBadge status={o.orderStatus} />
                  </TableCell>
                  <TableCell align="right">
                    {o.totalAmount != null ? formatCurrency(o.totalAmount) : "—"}
                  </TableCell>
                  <TableCell align="center">
                    <p className="whitespace-nowrap text-sm">
                      {formatDate(o.createdAt)}
                    </p>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}

      {hasNextPage && (
        <div className="mt-4 flex justify-center">
          <button
            onClick={() => fetchNextPage()}
            disabled={isFetchingNextPage}
            className="flex items-center gap-2 rounded-md bg-neutral-800 px-6 py-2 text-white disabled:opacity-50"
          >
            {isFetchingNextPage && <Loader2 className="h-4 w-4 animate-spin" />}
            {isFetchingNextPage ? "Loading…" : "Load more"}
          </button>
        </div>
      )}
    </>
  );
}
