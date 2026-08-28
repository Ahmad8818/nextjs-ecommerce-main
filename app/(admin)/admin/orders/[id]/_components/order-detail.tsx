"use client";

import { useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import axios from "axios";
import toast from "react-hot-toast";
import {
  ArrowLeft,
  Loader2,
  Package,
  MapPin,
  CreditCard,
  Activity,
  CheckCircle2,
  XCircle,
  RefreshCw,
  ShieldAlert,
  RotateCcw,
  ChevronRight,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatCurrency } from "@/lib/currency";
import { apiErrorMessage } from "@/lib/api-error";
import StatusBadge from "@/components/orders/status-badge";
import OrderTimeline from "@/components/orders/order-timeline";
import { statusLabel, type ClientOrder, type OrderStatus } from "@/components/orders/types";
import AdminBadge from "@/components/admin/ui/admin-badge";

type AdminOrder = ClientOrder & { allowedTransitions: OrderStatus[] };

const paymentTone: Record<string, "success" | "warning" | "danger" | "neutral" | "info"> = {
  PENDING: "warning",
  SUBMITTED: "info",
  VERIFIED: "success",
  PAID: "success",
  REJECTED: "danger",
  FAILED: "danger",
  REFUNDED: "neutral",
};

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
      <div className="flex min-h-[40vh] items-center justify-center rounded-2xl border border-neutral-200/80 bg-white shadow-card">
        <Loader2 className="h-7 w-7 animate-spin text-neutral-400" />
      </div>
    );
  }

  if (isError || !order) {
    return (
      <div className="flex flex-col items-center gap-4 rounded-2xl border border-red-200 bg-red-50/50 py-14 text-center shadow-subtle p-6">
        <ShieldAlert size={36} className="text-red-400" />
        <p className="text-sm font-semibold text-red-900">We couldn&apos;t load this order.</p>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => refetch()} className="rounded-full gap-2">
            <RefreshCw size={14} />
            <span>Try again</span>
          </Button>
          <Button asChild className="rounded-full">
            <Link href="/admin/orders">Back to orders</Link>
          </Button>
        </div>
      </div>
    );
  }

  const status = order.orderStatus ?? "PENDING";
  const isManual = ["JAZZCASH", "EASYPAISA", "BANK_TRANSFER"].includes(
    order.paymentMethodType ?? ""
  );
  const paymentStatus = order.payment?.status ?? order.paymentStatus ?? "PENDING";
  const canVerify =
    isManual && (paymentStatus === "PENDING" || paymentStatus === "SUBMITTED");
  const addr = order.shippingAddress;
  const allowed = order.allowedTransitions ?? [];

  return (
    <div className="space-y-6">
      {/* Breadcrumb back */}
      <Link
        href="/admin/orders"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-neutral-500 hover:text-neutral-900 transition-colors"
      >
        <ArrowLeft className="h-4 w-4" />
        <span>Back to Orders</span>
      </Link>

      {/* Header card */}
      <div className="rounded-2xl border border-neutral-200/80 bg-white p-6 shadow-card">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-3">
              <h2 className="text-xl font-extrabold text-neutral-900 tracking-tight">
                {order.orderNumber ?? order.id}
              </h2>
              <StatusBadge status={status} className="text-sm" />
            </div>
            <p className="mt-1.5 text-sm text-neutral-500">
              Placed {new Date(order.createdAt).toLocaleString("en-US", { timeZone: "UTC" })}
            </p>
            <p className="mt-0.5 text-sm font-semibold text-neutral-700">
              {order.customerName ?? "—"}
              {order.customerEmail ? (
                <span className="font-normal text-neutral-500"> · {order.customerEmail}</span>
              ) : null}
              {order.customerPhone ? (
                <span className="font-normal text-neutral-500"> · {order.customerPhone}</span>
              ) : null}
            </p>
          </div>
          <div className="text-right">
            <p className="text-2xl font-black text-neutral-900 tabular-nums">
              {order.totalAmount != null ? formatCurrency(order.totalAmount) : "—"}
            </p>
            <p className="text-xs text-neutral-500 mt-0.5">Order total</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Items + totals + timeline */}
        <div className="space-y-6 lg:col-span-2">

          {/* Items card */}
          <div className="rounded-2xl border border-neutral-200/80 bg-white shadow-card overflow-hidden">
            <div className="flex items-center gap-2.5 px-6 py-4 border-b border-neutral-100">
              <Package size={16} className="text-neutral-500" />
              <h3 className="text-sm font-extrabold uppercase tracking-wider text-neutral-700">
                Order Items
              </h3>
              <span className="ml-auto text-xs font-bold text-neutral-400 bg-neutral-100 rounded-full px-2 py-0.5">
                {order.orderItems.length}
              </span>
            </div>
            <ul className="divide-y divide-neutral-100">
              {order.orderItems.map((item) => (
                <li key={item.id} className="flex gap-4 px-6 py-4">
                  <div className="h-16 w-16 flex-shrink-0 overflow-hidden rounded-xl border border-neutral-200 bg-neutral-50">
                    {item.image ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={item.image}
                        alt={item.productName}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center">
                        <Package size={20} className="text-neutral-300" />
                      </div>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold text-neutral-900">{item.productName}</p>
                    <p className="text-xs font-medium text-neutral-500 mt-0.5">
                      {[item.size, item.color].filter(Boolean).join(" / ") || "—"}
                      {item.sku ? ` · SKU: ${item.sku}` : ""}
                    </p>
                    <p className="mt-1.5 text-xs text-neutral-500">
                      {item.unitPrice != null ? formatCurrency(item.unitPrice) : ""} × {item.quantity ?? 1}
                    </p>
                  </div>
                  <p className="text-sm font-extrabold text-neutral-900 tabular-nums">
                    {item.subtotal != null ? formatCurrency(item.subtotal) : ""}
                  </p>
                </li>
              ))}
            </ul>

            {/* Totals */}
            <div className="border-t border-neutral-100 bg-neutral-50/60 px-6 py-4 space-y-2">
              {order.subtotal != null && (
                <Row label="Subtotal" value={formatCurrency(order.subtotal + (order.discountAmount ?? 0))} />
              )}
              {order.discountAmount != null && order.discountAmount > 0 && (
                <Row label="Discount" value={`− ${formatCurrency(order.discountAmount)}`} valueClass="text-emerald-600 font-bold" />
              )}
              {order.deliveryCharge != null && (
                <Row
                  label="Delivery"
                  value={order.deliveryCharge > 0 ? formatCurrency(order.deliveryCharge) : "Free"}
                />
              )}
              <div className="flex items-center justify-between border-t border-neutral-200 pt-3 mt-2">
                <span className="text-sm font-extrabold text-neutral-900">Total</span>
                <span className="text-base font-black text-neutral-900 tabular-nums">
                  {order.totalAmount != null ? formatCurrency(order.totalAmount) : ""}
                </span>
              </div>
            </div>
          </div>

          {/* Timeline card */}
          <div className="rounded-2xl border border-neutral-200/80 bg-white shadow-card overflow-hidden">
            <div className="flex items-center gap-2.5 px-6 py-4 border-b border-neutral-100">
              <Activity size={16} className="text-neutral-500" />
              <h3 className="text-sm font-extrabold uppercase tracking-wider text-neutral-700">
                Order Timeline
              </h3>
            </div>
            <div className="px-6 py-5">
              <OrderTimeline history={order.statusHistory ?? []} />
            </div>
          </div>
        </div>

        {/* Sidebar panels */}
        <div className="space-y-6">

          {/* Shipping */}
          {addr && (
            <div className="rounded-2xl border border-neutral-200/80 bg-white shadow-card overflow-hidden">
              <div className="flex items-center gap-2.5 px-5 py-4 border-b border-neutral-100">
                <MapPin size={16} className="text-neutral-500" />
                <h3 className="text-sm font-extrabold uppercase tracking-wider text-neutral-700">
                  Shipping
                </h3>
              </div>
              <div className="px-5 py-4 text-sm space-y-0.5">
                <p className="font-bold text-neutral-900">{addr.fullName}</p>
                <p className="text-neutral-600">
                  {[addr.addressLine, addr.area, addr.city, addr.postalCode, addr.country]
                    .filter(Boolean)
                    .join(", ")}
                </p>
                {addr.phone && <p className="text-neutral-600">{addr.phone}</p>}
              </div>
            </div>
          )}

          {/* Payment */}
          <div className="rounded-2xl border border-neutral-200/80 bg-white shadow-card overflow-hidden">
            <div className="flex items-center gap-2.5 px-5 py-4 border-b border-neutral-100">
              <CreditCard size={16} className="text-neutral-500" />
              <h3 className="text-sm font-extrabold uppercase tracking-wider text-neutral-700">
                Payment
              </h3>
            </div>
            <div className="px-5 py-4 space-y-2.5 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-neutral-500 font-medium">Method</span>
                <span className="font-bold text-neutral-900">
                  {statusLabel(order.paymentMethodType ?? "—")}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-neutral-500 font-medium">Status</span>
                <AdminBadge variant={paymentTone[paymentStatus] ?? "neutral"}>
                  {statusLabel(paymentStatus)}
                </AdminBadge>
              </div>
              {order.payment?.payerName && (
                <div className="flex items-center justify-between">
                  <span className="text-neutral-500 font-medium">Payer</span>
                  <span className="font-bold text-neutral-900">
                    {order.payment.payerName}
                    {order.payment.payerPhone ? ` · ${order.payment.payerPhone}` : ""}
                  </span>
                </div>
              )}
              {order.payment?.reference && (
                <div className="flex items-center justify-between">
                  <span className="text-neutral-500 font-medium">Reference</span>
                  <span className="font-bold text-neutral-900 font-mono text-xs bg-neutral-100 px-2 py-1 rounded-lg">
                    {order.payment.reference}
                  </span>
                </div>
              )}
            </div>

            {order.payment?.proofUrl && (
              <a
                href={order.payment.proofUrl}
                target="_blank"
                rel="noreferrer"
                className="mx-5 mb-4 block overflow-hidden rounded-xl border border-neutral-200 hover:opacity-90 transition-opacity"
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
              <div className="px-5 pb-5 flex gap-2">
                <Button
                  className="flex-1 bg-emerald-600 hover:bg-emerald-700 rounded-xl gap-2"
                  disabled={payment.isPending}
                  onClick={() => payment.mutate({ action: "verify" })}
                >
                  <CheckCircle2 size={16} />
                  {payment.isPending ? "Working…" : "Verify Payment"}
                </Button>
                <Button
                  variant="outline"
                  className="rounded-xl gap-2"
                  disabled={payment.isPending}
                  onClick={() => setRejecting(true)}
                >
                  <XCircle size={16} />
                  Reject
                </Button>
              </div>
            )}

            {canVerify && rejecting && (
              <form
                className="px-5 pb-5 space-y-3"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!reason.trim()) {
                    toast.error("Please give a reason for rejecting.");
                    return;
                  }
                  payment.mutate({ action: "reject", reason: reason.trim() });
                }}
              >
                <label className="block text-xs font-bold text-neutral-700">
                  Rejection reason
                </label>
                <Input
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="e.g. Wrong reference number provided"
                  className="rounded-xl"
                />
                <div className="flex gap-2">
                  <Button type="submit" variant="destructive" disabled={payment.isPending} className="rounded-xl flex-1">
                    {payment.isPending ? "Rejecting…" : "Confirm Reject"}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => { setRejecting(false); setReason(""); }}
                    disabled={payment.isPending}
                    className="rounded-xl"
                  >
                    Cancel
                  </Button>
                </div>
              </form>
            )}
          </div>

          {/* Return request */}
          {order.returnRequest && (
            <div className="rounded-2xl border border-amber-200 bg-amber-50/60 shadow-subtle overflow-hidden">
              <div className="flex items-center gap-2.5 px-5 py-4 border-b border-amber-200/70">
                <RotateCcw size={16} className="text-amber-600" />
                <h3 className="text-sm font-extrabold uppercase tracking-wider text-amber-800">
                  Return Request
                </h3>
              </div>
              <div className="px-5 py-4 space-y-2 text-sm">
                <div className="flex items-center justify-between">
                  <span className="text-amber-700 font-medium">Status</span>
                  <span className="font-bold text-amber-900">
                    {statusLabel(order.returnRequest.status)}
                  </span>
                </div>
                <p className="text-neutral-600 text-xs leading-relaxed mt-1">
                  {order.returnRequest.reason}
                </p>
                {order.returnRequest.note && (
                  <p className="text-neutral-600 text-xs leading-relaxed">
                    Note: {order.returnRequest.note}
                  </p>
                )}
                {order.returnRequest.imageUrl && (
                  <a
                    href={order.returnRequest.imageUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex text-xs font-semibold text-sky-700 hover:text-sky-900 hover:underline"
                  >
                    View return image
                  </a>
                )}
                <Link
                  href={`/admin/returns`}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-sky-700 hover:text-sky-900 transition-colors mt-1"
                >
                  Manage in Returns
                  <ChevronRight size={12} />
                </Link>
              </div>
            </div>
          )}

          {/* Status transition */}
          <div className="rounded-2xl border border-neutral-200/80 bg-white shadow-card overflow-hidden">
            <div className="flex items-center gap-2.5 px-5 py-4 border-b border-neutral-100">
              <Activity size={16} className="text-neutral-500" />
              <h3 className="text-sm font-extrabold uppercase tracking-wider text-neutral-700">
                Update Status
              </h3>
            </div>
            <div className="px-5 py-4">
              {allowed.length === 0 ? (
                <p className="text-sm text-neutral-500">
                  No further transitions available from <strong>{statusLabel(status)}</strong>.
                </p>
              ) : (
                <form
                  className="space-y-3"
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
                    className="w-full rounded-xl border border-neutral-200/80 bg-neutral-50 px-3 py-2.5 text-sm font-semibold text-neutral-700 outline-none focus:border-neutral-900 focus:bg-white transition-colors"
                  >
                    <option value="">Select next status…</option>
                    {allowed.map((s) => (
                      <option key={s} value={s}>
                        {statusLabel(s)}
                      </option>
                    ))}
                  </select>
                  <Input
                    placeholder="Note for customer (optional)"
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    className="rounded-xl"
                  />
                  <Button
                    type="submit"
                    disabled={transition.isPending || !nextStatus}
                    className="w-full rounded-xl font-bold"
                  >
                    {transition.isPending ? (
                      <span className="flex items-center gap-2">
                        <Loader2 size={14} className="animate-spin" />
                        Updating…
                      </span>
                    ) : (
                      "Apply Status Update"
                    )}
                  </Button>
                </form>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function Row({
  label,
  value,
  valueClass = "font-semibold text-neutral-900",
}: {
  label: string;
  value: string;
  valueClass?: string;
}) {
  return (
    <div className="flex items-center justify-between text-sm">
      <span className="text-neutral-500">{label}</span>
      <span className={valueClass}>{value}</span>
    </div>
  );
}
