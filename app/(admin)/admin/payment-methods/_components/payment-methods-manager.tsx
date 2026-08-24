"use client";
import axios from "axios";
import Link from "next/link";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import Paper from "@mui/material/Paper";
import DeleteIcon from "@mui/icons-material/Delete";
import EditIcon from "@mui/icons-material/Edit";
import ArrowUpwardIcon from "@mui/icons-material/ArrowUpward";
import ArrowDownwardIcon from "@mui/icons-material/ArrowDownward";
import toast from "react-hot-toast";
import Spinner from "@/components/Spinner";
import TitleHeader from "@/app/(admin)/_components/title-header";

interface AdminPaymentMethod {
  id: string;
  name: string;
  type: "STRIPE" | "JAZZCASH" | "EASYPAISA" | "BANK_TRANSFER";
  logoUrl: string | null;
  qrUrl: string | null;
  accountTitle: string | null;
  accountNumber: string | null;
  instructions: string | null;
  sortOrder: number;
  enabled: boolean;
}

const TYPE_LABEL: Record<AdminPaymentMethod["type"], string> = {
  STRIPE: "Stripe (online)",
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
    <>
      <TitleHeader
        title="Payment Methods"
        count={methods.length}
        description="Only enabled methods appear at checkout. Reorder to control their display order. Gateway credentials are never exposed to customers."
        url="/admin/payment-methods/new"
      />

      {isLoading ? (
        <Spinner />
      ) : isError ? (
        <div className="flex flex-col items-center gap-3 py-10">
          <p>Something went wrong loading payment methods.</p>
          <button
            onClick={() => refetch()}
            className="rounded-md bg-neutral-800 px-4 py-2 text-white"
          >
            Retry
          </button>
        </div>
      ) : methods.length === 0 ? (
        <p className="py-10 text-center text-neutral-500">
          No payment methods yet. Add Stripe, JazzCash, Easypaisa or Bank Transfer.
        </p>
      ) : (
        <TableContainer component={Paper}>
          <Table sx={{ minWidth: 760 }} aria-label="payment methods table">
            <TableHead>
              <TableRow>
                <TableCell>
                  <p className="text-gray-700">Method</p>
                </TableCell>
                <TableCell>
                  <p className="text-gray-700">Type</p>
                </TableCell>
                <TableCell>
                  <p className="text-gray-700">Account</p>
                </TableCell>
                <TableCell align="center">
                  <p className="text-gray-700">Status</p>
                </TableCell>
                <TableCell align="center">
                  <p className="text-gray-700">Order</p>
                </TableCell>
                <TableCell align="center">
                  <p className="text-gray-700">Actions</p>
                </TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {methods.map((m, index) => (
                <TableRow
                  key={m.id}
                  sx={{ "&:last-child td, &:last-child th": { border: 0 } }}
                >
                  <TableCell component="th" scope="row">
                    <div className="flex items-center gap-3">
                      {m.logoUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={m.logoUrl}
                          alt={m.name}
                          className="h-8 w-8 rounded object-contain"
                        />
                      ) : (
                        <span className="flex h-8 w-8 items-center justify-center rounded bg-neutral-100 text-xs text-neutral-400">
                          {m.name.charAt(0).toUpperCase()}
                        </span>
                      )}
                      <span className="font-medium">{m.name}</span>
                    </div>
                  </TableCell>
                  <TableCell>{TYPE_LABEL[m.type]}</TableCell>
                  <TableCell>
                    {m.type === "STRIPE" ? (
                      <span className="text-xs text-neutral-500">
                        Handled by Stripe
                      </span>
                    ) : m.accountTitle || m.accountNumber ? (
                      <div className="text-xs text-neutral-600">
                        {m.accountTitle && <div>{m.accountTitle}</div>}
                        {m.accountNumber && (
                          <div className="font-mono">{m.accountNumber}</div>
                        )}
                      </div>
                    ) : (
                      <span className="text-neutral-400">—</span>
                    )}
                  </TableCell>
                  <TableCell align="center">
                    <button
                      onClick={() => toggleMutation.mutate(m)}
                      disabled={toggleMutation.isPending}
                      className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                        m.enabled
                          ? "bg-green-100 text-green-700 hover:bg-green-200"
                          : "bg-neutral-200 text-neutral-500 hover:bg-neutral-300"
                      }`}
                      aria-label={m.enabled ? "Disable method" : "Enable method"}
                    >
                      {m.enabled ? "Enabled" : "Disabled"}
                    </button>
                  </TableCell>
                  <TableCell align="center">
                    <div className="flex items-center justify-center">
                      <button
                        onClick={() => move(index, -1)}
                        disabled={index === 0 || reorderMutation.isPending}
                        aria-label="Move up"
                        className="disabled:opacity-30"
                      >
                        <ArrowUpwardIcon fontSize="small" />
                      </button>
                      <button
                        onClick={() => move(index, 1)}
                        disabled={
                          index === methods.length - 1 || reorderMutation.isPending
                        }
                        aria-label="Move down"
                        className="disabled:opacity-30"
                      >
                        <ArrowDownwardIcon fontSize="small" />
                      </button>
                    </div>
                  </TableCell>
                  <TableCell align="center">
                    <Link
                      href={`/admin/payment-methods/edit/${m.id}`}
                      aria-label="Edit method"
                    >
                      <EditIcon />
                    </Link>
                    <button
                      onClick={() => onDelete(m)}
                      disabled={deleteMutation.isPending}
                      aria-label="Delete method"
                      className="ml-2"
                    >
                      <DeleteIcon className="text-red-600" />
                    </button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}
    </>
  );
};

export default PaymentMethodsManager;
