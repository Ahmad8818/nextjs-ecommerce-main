"use client";

import { useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import axios from "axios";
import toast from "react-hot-toast";
import { ArrowLeft, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatCurrency } from "@/lib/currency";
import { apiErrorMessage } from "@/lib/api-error";
import StatusBadge from "@/components/orders/status-badge";
import OrderTimeline from "@/components/orders/order-timeline";
import { statusLabel, type ClientOrder, type OrderStatus } from "@/components/orders/types";

type AdminOrder = ClientOrder & { allowedTransitions: OrderStatus[] };

export default function OrderDetail({ id }: { id: string }) {
  const qc = useQueryClient();
  const orderKey = ["admin", "order", id] as const;
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");
  const [nextStatus, setNextStatus] = useState("");
  const [message, setMessage] = useState("");

  const { data: order, isLoading, isError, refetch } = useQuery({
    queryKey: orderKey,
    queryFn: async () =>
      (await axios.get<AdminOrder>(`/api/admin/orders/${id}`)).data,
  });

  const refresh = () => {
    qc.invalidateQueries({ queryKey: orderKey });
    qc.invalidateQueries({ queryKey: ["admin-orders"] });
  };

  const payment = useMutation({
    mutationFn: async (body: { action: "verify" | "reject"; reason?: string }) =>
      axios.post(`/api/admin/orders/${id}/payment`, body),
    onSuccess: (_res, vars) => {
      toast.success(vars.action === "verify" ? "Payment verified" : "Payment rejected");
      setRejecting(false);
      setReason("");
      refresh();
    },
    onError: (err) => toast.error(apiErrorMessage(err, "Could not update payment")),
  });

  const transition = useMutation({
    mutationFn: async () =>
      axios.patch(`/api/admin/orders/${id}`, {
        status: nextStatus,
        message: message.trim() ? message.trim() : null,
      }),
    onSuccess: () => {
      toast.success("Order status updated");
      setNextStatus("");
      setMessage("");
      refresh();
    },
    onError: (err) => toast.error(apiErrorMessage(err, "Could not update status")),
  });

  if (isLoading) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center rounded-lg border border-neutral-200 bg-white">
        <Loader2 className="h-6 w-6 animate-spin text-neutral-400" />
      </div>
    );
  }

  if (isError || !order) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-lg border border-neutral-200 bg-white py-12 text-center">
        <p className="text-neutral-600">We couldn&apos;t load this order.</p>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => refetch()}>
            Try again
          </Button>
          <Link href="/admin/orders">
            <Button>Back to orders</Button>
          </Link>
        </div>
      </div>
    );
  }

  const status = order.orderStatus ?? "PENDING";
  const isManual = order.paymentMethodType !== "STRIPE";
  const paymentStatus = order.payment?.status ?? order.paymentStatus ?? "PENDING";
  const canVerify =
    isManual && (paymentStatus === "PENDING" || paymentStatus === "SUBMITTED");
  const addr = order.shippingAddress;
  const allowed = order.allowedTransitions ?? [];

  return (
    <div className="space-y-6">
      <Link
        href="/admin/orders"
        className="inline-flex items-center gap-1 text-sm text-neutral-500 hover:text-neutral-900"
      >
        <ArrowLeft className="h-4 w-4" /> Back to orders
      </Link>

      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-neutral-200 bg-white p-6">
        <div>
          <h2 className="text-xl font-bold text-neutral-900">
            {order.orderNumber ?? order.id}
          </h2>
          <p className="mt-1 text-sm text-neutral-500">
            Placed {new Date(order.createdAt).toLocaleString()}
          </p>
          <p className="mt-0.5 text-sm text-neutral-500">
            {order.customerName ?? "—"}
            {order.customerEmail ? ` · ${order.customerEmail}` : ""}
            {order.customerPhone ? ` · ${order.customerPhone}` : ""}
          </p>
        </div>
        <StatusBadge status={status} className="text-sm" />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Items + totals + timeline */}
        <div className="space-y-6 lg:col-span-2">
          <div className="rounded-lg border border-neutral-200 bg-white p-6">
            <h3 className="text-base font-semibold text-neutral-900">Items</h3>
            <ul className="mt-4 divide-y divide-neutral-100">
              {order.orderItems.map((item) => (
                <li key={item.id} className="flex gap-3 py-3">
                  <div className="h-16 w-16 flex-shrink-0 overflow-hidden rounded border bg-neutral-50">
                    {item.image ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={item.image}
                        alt={item.productName}
                        className="h-full w-full object-cover"
                      />
                    ) : null}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-neutral-900">
                      {item.productName}
                    </p>
                    <p className="text-xs text-neutral-500">
                      {[item.size, item.color].filter(Boolean).join(" / ") || "—"}
                      {item.sku ? ` · ${item.sku}` : ""}
                    </p>
                    <p className="mt-1 text-xs text-neutral-500">
                      {item.unitPrice != null ? formatCurrency(item.unitPrice) : ""} ×{" "}
                      {item.quantity ?? 1}
                    </p>
                  </div>
                  <p className="text-sm font-medium text-neutral-900">
                    {item.subtotal != null ? formatCurrency(item.subtotal) : ""}
                  </p>
                </li>
              ))}
            </ul>

            <div className="mt-4 space-y-2 border-t border-neutral-100 pt-4 text-sm">
              {order.subtotal != null && (
                // Pre-discount subtotal so original − discount + delivery = total.
                <Row
                  label="Subtotal"
                  value={formatCurrency(order.subtotal + (order.discountAmount ?? 0))}
                />
              )}
              {order.discountAmount != null && order.discountAmount > 0 && (
                <Row
                  label="Discount"
                  value={`− ${formatCurrency(order.discountAmount)}`}
                  valueClass="text-emerald-600"
                />
              )}
              {order.deliveryCharge != null && (
                <Row
                  label="Delivery"
                  value={
                    order.deliveryCharge > 0
                      ? formatCurrency(order.deliveryCharge)
                      : "Free"
                  }
                />
              )}
              <div className="flex items-center justify-between border-t border-neutral-100 pt-3 text-base font-semibold">
                <span>Total</span>
                <span>
                  {order.totalAmount != null ? formatCurrency(order.totalAmount) : ""}
                </span>
              </div>
            </div>
          </div>

          <div className="rounded-lg border border-neutral-200 bg-white p-6">
            <h3 className="mb-4 text-base font-semibold text-neutral-900">Timeline</h3>
            <OrderTimeline history={order.statusHistory ?? []} />
          </div>
        </div>

        {/* Side: shipping, payment + verify/reject, status control */}
        <div className="space-y-6">
          {addr && (
            <div className="rounded-lg border border-neutral-200 bg-white p-6">
              <h3 className="text-base font-semibold text-neutral-900">Shipping to</h3>
              <div className="mt-3 text-sm text-neutral-600">
                <p className="font-medium text-neutral-900">{addr.fullName}</p>
                <p className="mt-0.5">
                  {[addr.addressLine, addr.area, addr.city, addr.postalCode, addr.country]
                    .filter(Boolean)
                    .join(", ")}
                </p>
                <p className="mt-0.5">{addr.phone}</p>
              </div>
            </div>
          )}

          {/* Payment */}
          <div className="rounded-lg border border-neutral-200 bg-white p-6">
            <h3 className="text-base font-semibold text-neutral-900">Payment</h3>
            <div className="mt-3 space-y-1 text-sm text-neutral-600">
              <p>
                Method:{" "}
                <span className="font-medium text-neutral-900">
                  {statusLabel(order.paymentMethodType ?? "—")}
                </span>
              </p>
              <p>
                Status:{" "}
                <span className="font-medium text-neutral-900">
                  {statusLabel(paymentStatus)}
                </span>
              </p>
              {order.payment?.payerName && (
                <p>
                  Payer:{" "}
                  <span className="font-medium text-neutral-900">
                    {order.payment.payerName}
                    {order.payment.payerPhone ? ` · ${order.payment.payerPhone}` : ""}
                  </span>
                </p>
              )}
              {order.payment?.reference && (
                <p>
                  Reference:{" "}
                  <span className="font-medium text-neutral-900">
                    {order.payment.reference}
                  </span>
                </p>
              )}
            </div>

            {order.payment?.proofUrl && (
              <a
                href={order.payment.proofUrl}
                target="_blank"
                rel="noreferrer"
                className="mt-3 block overflow-hidden rounded-md border border-neutral-200"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={order.payment.proofUrl}
                  alt="Payment receipt"
                  className="max-h-52 w-full object-contain bg-neutral-50"
                />
              </a>
            )}

            {canVerify && !rejecting && (
              <div className="mt-4 flex gap-2">
                <Button
                  className="bg-emerald-600 hover:bg-emerald-700"
                  disabled={payment.isPending}
                  onClick={() => payment.mutate({ action: "verify" })}
                >
                  {payment.isPending ? "Working…" : "Verify payment"}
                </Button>
                <Button
                  variant="outline"
                  disabled={payment.isPending}
                  onClick={() => setRejecting(true)}
                >
                  Reject
                </Button>
              </div>
            )}

            {canVerify && rejecting && (
              <form
                className="mt-4 space-y-3"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!reason.trim()) {
                    toast.error("Please give a reason for rejecting.");
                    return;
                  }
                  payment.mutate({ action: "reject", reason: reason.trim() });
                }}
              >
                <label className="block text-xs font-medium text-neutral-600">
                  Rejection reason
                </label>
                <Input value={reason} onChange={(e) => setReason(e.target.value)} />
                <div className="flex gap-2">
                  <Button type="submit" variant="destructive" disabled={payment.isPending}>
                    {payment.isPending ? "Rejecting…" : "Confirm reject"}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setRejecting(false);
                      setReason("");
                    }}
                    disabled={payment.isPending}
                  >
                    Cancel
                  </Button>
                </div>
              </form>
            )}
          </div>

          {order.returnRequest && (
            <div className="rounded-lg border border-neutral-200 bg-white p-6">
              <h3 className="text-base font-semibold text-neutral-900">Return</h3>
              <p className="mt-2 text-sm text-neutral-600">
                Status:{" "}
                <span className="font-medium text-neutral-900">
                  {statusLabel(order.returnRequest.status)}
                </span>
              </p>
              <p className="mt-1 text-sm text-neutral-500">{order.returnRequest.reason}</p>
            </div>
          )}

          {/* Status transition */}
          <div className="rounded-lg border border-neutral-200 bg-white p-6">
            <h3 className="text-base font-semibold text-neutral-900">Update status</h3>
            {allowed.length === 0 ? (
              <p className="mt-2 text-sm text-neutral-500">
                No further transitions from {statusLabel(status)}.
              </p>
            ) : (
              <form
                className="mt-3 space-y-3"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!nextStatus) {
                    toast.error("Choose a status.");
                    return;
                  }
                  transition.mutate();
                }}
              >
                <select
                  value={nextStatus}
                  onChange={(e) => setNextStatus(e.target.value)}
                  className="w-full rounded-md border border-neutral-300 px-3 py-2 text-sm outline-none focus:border-neutral-500"
                >
                  <option value="">Select next status…</option>
                  {allowed.map((s) => (
                    <option key={s} value={s}>
                      {statusLabel(s)}
                    </option>
                  ))}
                </select>
                <Input
                  placeholder="Note (optional)"
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                />
                <Button type="submit" disabled={transition.isPending || !nextStatus}>
                  {transition.isPending ? "Updating…" : "Update status"}
                </Button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function Row({
  label,
  value,
  valueClass = "text-neutral-900",
}: {
  label: string;
  value: string;
  valueClass?: string;
}) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-neutral-600">{label}</span>
      <span className={valueClass}>{value}</span>
    </div>
  );
}
