"use client";
import TitleHeader from "@/app/(admin)/_components/title-header";
import axios from "axios";
import Link from "next/link";
import { useMemo, useState } from "react";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import Paper from "@mui/material/Paper";
import { useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import formatDate from "@/app/utils/formateDate";
import Spinner from "@/components/Spinner";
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

const statusChip: Record<ReturnStatus, string> = {
  REQUESTED: "bg-amber-100 text-amber-800",
  APPROVED: "bg-sky-100 text-sky-800",
  REJECTED: "bg-red-100 text-red-700",
  PROCESSING: "bg-indigo-100 text-indigo-800",
  REFUNDED: "bg-emerald-100 text-emerald-800",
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

  if (isLoading) return <Spinner />;

  if (isError) {
    return (
      <div className="flex flex-col items-center gap-3 py-10">
        <p>Something went wrong loading returns.</p>
        <Button onClick={() => refetch()} variant="outline">
          Retry
        </Button>
      </div>
    );
  }

  return (
    <>
      <TitleHeader
        title="Returns"
        description="Review return requests. Approve, reject or refund — each decision updates the order and the customer's tracking timeline."
        count={rows.length}
      />

      <div className="mb-4 flex rounded-md border p-0.5 w-fit">
        {STATUS_TABS.map((t) => (
          <button
            key={t.key || "all"}
            onClick={() => setStatus(t.key)}
            className={`rounded px-3 py-1.5 text-sm font-medium transition ${
              status === t.key
                ? "bg-slate-800 text-white"
                : "text-neutral-600 hover:bg-neutral-100"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {rows.length === 0 ? (
        <div className="rounded-md border border-dashed py-16 text-center text-gray-500">
          No return requests{status ? " with this status" : ""}.
        </div>
      ) : (
        <TableContainer component={Paper}>
          <Table sx={{ minWidth: 860 }} aria-label="returns table">
            <TableHead>
              <TableRow>
                <TableCell>
                  <p className="text-gray-700">Order</p>
                </TableCell>
                <TableCell>
                  <p className="text-gray-700">Customer</p>
                </TableCell>
                <TableCell>
                  <p className="text-gray-700">Reason</p>
                </TableCell>
                <TableCell align="center">
                  <p className="text-gray-700">Requested</p>
                </TableCell>
                <TableCell align="center">
                  <p className="text-gray-700">Status</p>
                </TableCell>
                <TableCell align="right">
                  <p className="text-gray-700">Actions</p>
                </TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {rows.map((row) => (
                <TableRow
                  key={row.id}
                  sx={{ "&:last-child td, &:last-child th": { border: 0 } }}
                >
                  <TableCell component="th" scope="row">
                    {row.order?.id ? (
                      <Link
                        href={`/admin/orders/${row.order.id}`}
                        className="font-medium text-sky-700 hover:underline"
                      >
                        {row.order.orderNumber ?? "View order"}
                      </Link>
                    ) : (
                      <span className="text-neutral-400">—</span>
                    )}
                    <p className="text-xs text-gray-500">
                      {row.order?.totalAmount != null
                        ? formatCurrency(row.order.totalAmount)
                        : ""}
                    </p>
                  </TableCell>
                  <TableCell>
                    <p className="font-medium">{row.user?.name || "—"}</p>
                    <p className="text-xs text-gray-500">{row.user?.email}</p>
                  </TableCell>
                  <TableCell>
                    <p className="max-w-[260px] whitespace-pre-wrap text-sm">
                      {row.reason}
                    </p>
                    {row.note && (
                      <p className="mt-1 max-w-[260px] whitespace-pre-wrap text-xs text-gray-500">
                        {row.note}
                      </p>
                    )}
                  </TableCell>
                  <TableCell align="center">
                    <p className="whitespace-nowrap text-sm">
                      {formatDate(row.requestedAt)}
                    </p>
                  </TableCell>
                  <TableCell align="center">
                    <span
                      className={`rounded px-2 py-0.5 text-xs font-medium ${statusChip[row.status]}`}
                    >
                      {row.status}
                    </span>
                  </TableCell>
                  <TableCell align="right">
                    <div className="flex items-center justify-end gap-2">
                      {row.status === "REQUESTED" && (
                        <>
                          <Button
                            size="sm"
                            disabled={actionMutation.isPending}
                            onClick={() => act(row, "RETURN_APPROVED", "Approve")}
                          >
                            Approve
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={actionMutation.isPending}
                            onClick={() => act(row, "RETURN_REJECTED", "Reject")}
                          >
                            Reject
                          </Button>
                        </>
                      )}
                      {row.status === "APPROVED" && (
                        <Button
                          size="sm"
                          disabled={actionMutation.isPending}
                          onClick={() => act(row, "REFUNDED", "Mark refunded for")}
                        >
                          Mark refunded
                        </Button>
                      )}
                      {(row.status === "REJECTED" ||
                        row.status === "REFUNDED" ||
                        row.status === "PROCESSING") && (
                        <span className="text-xs text-gray-400">No action</span>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}

      {hasNextPage && (
        <div className="mt-4 flex justify-center">
          <Button
            variant="outline"
            onClick={() => fetchNextPage()}
            disabled={isFetchingNextPage}
          >
            {isFetchingNextPage ? "Loading…" : "Load more"}
          </Button>
        </div>
      )}
    </>
  );
};

export default ReturnsTable;
