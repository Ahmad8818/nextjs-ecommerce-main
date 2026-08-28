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
import PaymentProofForm from "@/components/checkout/payment-proof-form";
import { statusLabel, type ClientOrder } from "@/components/orders/types";

export default function OrderDetailPage({ params }: { params: { id: string } }) {
  const { id } = params;
  const qc = useQueryClient();
  const orderKey = ["account", "order", id] as const;
  const [action, setAction] = useState<null | "cancel" | "return">(null);
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");

  const { data: order, isLoading, isError, refetch } = useQuery({
    queryKey: orderKey,
    queryFn: async () => (await axios.get<ClientOrder>(`/api/account/orders/${id}`)).data,
  });

  const refresh = () => {
    qc.invalidateQueries({ queryKey: orderKey });
    qc.invalidateQueries({ queryKey: ["account", "orders"] });
  };

  const cancel = useMutation({
    mutationFn: async () =>
      axios.post(`/api/account/orders/${id}/cancel`, {
        reason: reason.trim() ? reason.trim() : null,
      }),
    onSuccess: () => {
      toast.success("Order cancelled");
      setAction(null);
      setReason("");
      refresh();
    },
    onError: (err) => toast.error(apiErrorMessage(err, "Could not cancel order")),
  });

  const returnReq = useMutation({
    mutationFn: async () =>
      axios.post(`/api/account/orders/${id}/return`, {
        reason: reason.trim(),
        note: note.trim() ? note.trim() : null,
      }),
    onSuccess: () => {
      toast.success("Return requested");
      setAction(null);
      setReason("");
      setNote("");
      refresh();
    },
    onError: (err) => toast.error(apiErrorMessage(err, "Could not request return")),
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
          <Button asChild>
            <Link href="/account/orders">Back to orders</Link>
          </Button>
        </div>
      </div>
    );
  }

  const status = order.orderStatus ?? "PENDING";
  const isManual = ["JAZZCASH", "EASYPAISA", "BANK_TRANSFER"].includes(
    order.paymentMethodType ?? ""
  );
  const paymentStatus = order.payment?.status ?? order.paymentStatus;
  const needsProof = isManual && (paymentStatus === "PENDING" || !order.payment);
  const canCancel = status === "PENDING" || status === "PAYMENT_PENDING";
  const canReturn = status === "DELIVERED" && !order.returnRequest;
  const addr = order.shippingAddress;

  return (
    <div className="space-y-6">
      <Link
        href="/account/orders"
        className="inline-flex items-center gap-1 text-sm text-neutral-500 hover:text-neutral-900"
      >
        <ArrowLeft className="h-4 w-4" /> Back to orders
      </Link>

      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-neutral-200 bg-white p-6">
        <div>
          <h2 className="text-xl font-bold text-neutral-900">{order.orderNumber ?? order.id}</h2>
          <p className="mt-1 text-sm text-neutral-500">
            Placed {new Date(order.createdAt).toLocaleString("en-US", { timeZone: "UTC" })}
          </p>
        </div>
        <StatusBadge status={status} className="text-sm" />
      </div>

      {/* Manual payment: submit proof */}
      {needsProof && (
        <div className="rounded-lg border border-amber-200 bg-amber-50/60 p-6">
          <h3 className="text-base font-semibold text-neutral-900">Complete your payment</h3>
          <p className="mb-4 mt-1 text-sm text-neutral-600">
            Pay{" "}
            <span className="font-medium text-neutral-900">
              {order.totalAmount != null ? formatCurrency(order.totalAmount) : ""}
            </span>{" "}
            using your selected method, then submit the payer details below.
          </p>
          <PaymentProofForm
            orderId={order.id}
            defaultName={order.customerName ?? ""}
            defaultPhone={order.customerPhone ?? ""}
            onSubmitted={refresh}
          />
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Items + totals */}
        <div className="lg:col-span-2 space-y-6">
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
                    <p className="text-sm font-medium text-neutral-900">{item.productName}</p>
                    <p className="text-xs text-neutral-500">
                      {[item.size, item.color].filter(Boolean).join(" / ") || "—"}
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
                    order.deliveryCharge > 0 ? formatCurrency(order.deliveryCharge) : "Free"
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

          {/* Timeline */}
          <div className="rounded-lg border border-neutral-200 bg-white p-6">
            <h3 className="mb-4 text-base font-semibold text-neutral-900">Tracking</h3>
            <OrderTimeline history={order.statusHistory ?? []} />
          </div>
        </div>

        {/* Side: address, payment, actions */}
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
                  {statusLabel(paymentStatus ?? "PENDING")}
                </span>
              </p>
              {order.payment?.reference && (
                <p>
                  Reference:{" "}
                  <span className="font-medium text-neutral-900">{order.payment.reference}</span>
                </p>
              )}
              {order.payment?.proofUrl && (
                <a
                  href={order.payment.proofUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-block pt-1 font-medium text-blue-600 underline"
                >
                  View submitted receipt
                </a>
              )}
            </div>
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

          {/* Actions */}
          {(canCancel || canReturn) && (
            <div className="rounded-lg border border-neutral-200 bg-white p-6">
              <h3 className="text-base font-semibold text-neutral-900">Actions</h3>

              {action === null && (
                <div className="mt-3 flex flex-col gap-2">
                  {canCancel && (
                    <Button variant="destructive" onClick={() => setAction("cancel")}>
                      Cancel order
                    </Button>
                  )}
                  {canReturn && (
                    <Button variant="outline" onClick={() => setAction("return")}>
                      Request a return
                    </Button>
                  )}
                </div>
              )}

              {action === "cancel" && (
                <form
                  className="mt-3 space-y-3"
                  onSubmit={(e) => {
                    e.preventDefault();
                    cancel.mutate();
                  }}
                >
                  <label className="block text-xs font-medium text-neutral-600">
                    Reason (optional)
                  </label>
                  <Input value={reason} onChange={(e) => setReason(e.target.value)} />
                  <div className="flex gap-2">
                    <Button type="submit" variant="destructive" disabled={cancel.isPending}>
                      {cancel.isPending ? "Cancelling…" : "Confirm cancel"}
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setAction(null)}
                      disabled={cancel.isPending}
                    >
                      Keep order
                    </Button>
                  </div>
                </form>
              )}

              {action === "return" && (
                <form
                  className="mt-3 space-y-3"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!reason.trim()) {
                      toast.error("Please give a reason for the return.");
                      return;
                    }
                    returnReq.mutate();
                  }}
                >
                  <div>
                    <label className="mb-1 block text-xs font-medium text-neutral-600">Reason</label>
                    <Input value={reason} onChange={(e) => setReason(e.target.value)} />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-neutral-600">
                      Note (optional)
                    </label>
                    <Input value={note} onChange={(e) => setNote(e.target.value)} />
                  </div>
                  <div className="flex gap-2">
                    <Button type="submit" disabled={returnReq.isPending}>
                      {returnReq.isPending ? "Submitting…" : "Submit return"}
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setAction(null)}
                      disabled={returnReq.isPending}
                    >
                      Cancel
                    </Button>
                  </div>
                </form>
              )}
            </div>
          )}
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
