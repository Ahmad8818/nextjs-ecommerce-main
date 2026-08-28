"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import axios from "axios";
import { CheckCircle2, Clock, Loader2 } from "lucide-react";
import useCart from "@/hooks/use-cart";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { formatCurrency } from "@/lib/currency";
import StatusBadge from "@/components/orders/status-badge";
import PaymentProofForm from "@/components/checkout/payment-proof-form";
import type { ClientOrder } from "@/components/orders/types";

export default function SuccessClient() {
  const router = useRouter();
  const params = useSearchParams();
  const orderNumber = params.get("order");
  const { isAuthenticated, isLoading: authLoading } = useAuth();
  const clear = useCart((s) => s.clear);
  const cleared = useRef(false);

  useEffect(() => {
    if (!authLoading && !isAuthenticated) router.replace("/login");
  }, [authLoading, isAuthenticated, router]);

  const { data: order, isLoading, isError, refetch } = useQuery({
    queryKey: ["order-by-number", orderNumber],
    enabled: Boolean(orderNumber) && isAuthenticated,
    queryFn: async () => {
      const res = await axios.get<ClientOrder>(
        `/api/account/orders/by-number/${encodeURIComponent(orderNumber as string)}`
      );
      return res.data;
    },
  });

  // The order now exists server-side — safe to empty the local cart (once).
  useEffect(() => {
    if (order && !cleared.current) {
      clear();
      cleared.current = true;
    }
  }, [order, clear]);

  if (authLoading || isLoading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-neutral-400" />
      </div>
    );
  }

  if (!orderNumber || isError || !order) {
    return (
      <div className="mx-auto flex min-h-[60vh] max-w-2xl flex-col items-center justify-center gap-3 px-4 text-center">
        <h1 className="text-2xl font-bold text-neutral-900">Order not found</h1>
        <p className="text-neutral-500">
          We couldn&apos;t load this order. It may still be processing.
        </p>
        <div className="flex gap-3">
          <Button variant="outline" onClick={() => refetch()}>
            Try again
          </Button>
          <Button asChild>
            <Link href="/account/orders">My orders</Link>
          </Button>
        </div>
      </div>
    );
  }

  const isManual = ["JAZZCASH", "EASYPAISA", "BANK_TRANSFER"].includes(
    order.paymentMethodType ?? ""
  );
  const isCOD = order.paymentMethodType === "COD";
  const paymentStatus = order.payment?.status ?? order.paymentStatus;
  const needsProof = isManual && (paymentStatus === "PENDING" || !order.payment);
  const proofSubmitted = isManual && paymentStatus === "SUBMITTED";
  const paid = paymentStatus === "PAID" || paymentStatus === "VERIFIED";

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-col items-center text-center">
        <CheckCircle2 className="h-12 w-12 text-emerald-500" />
        <h1 className="mt-3 text-2xl font-bold text-neutral-900 sm:text-3xl">
          Thank you — your order is placed
        </h1>
        <p className="mt-1 text-neutral-500">
          Order <span className="font-medium text-neutral-800">{order.orderNumber}</span>
        </p>
        <div className="mt-3">
          <StatusBadge status={order.orderStatus} />
        </div>
      </div>

      {/* Payment next-step */}
      {needsProof && (
        <div className="mt-8 rounded-lg border border-amber-200 bg-amber-50/60 p-5">
          <div className="mb-2 flex items-center gap-2">
            <Clock className="h-5 w-5 text-amber-600" />
            <h2 className="text-base font-semibold text-neutral-900">Complete your payment</h2>
          </div>
          <p className="mb-4 text-sm text-neutral-600">
            Send the total{" "}
            <span className="font-medium text-neutral-900">
              {order.totalAmount != null ? formatCurrency(order.totalAmount) : ""}
            </span>{" "}
            using your chosen method, then submit the payer details below. We verify manually
            before dispatch.
          </p>
          <PaymentProofForm
            orderId={order.id}
            defaultName={order.customerName ?? ""}
            defaultPhone={order.customerPhone ?? ""}
            onSubmitted={() => refetch()}
          />
        </div>
      )}
      {proofSubmitted && (
        <div className="mt-8 rounded-md bg-amber-50 px-4 py-3 text-sm text-amber-700">
          Your payment details were submitted and are awaiting verification.
        </div>
      )}
      {isCOD && !paid && (
        <div className="mt-8 rounded-md bg-blue-50 px-4 py-3 text-sm text-blue-700">
          This is a Cash on Delivery order. You will pay cash when your order is delivered to your doorstep.
        </div>
      )}
      {!isManual && !isCOD && !paid && (
        <div className="mt-8 rounded-md bg-blue-50 px-4 py-3 text-sm text-blue-700">
          We&apos;re confirming your payment. This page will reflect the status once your bank
          confirms — no action needed.
        </div>
      )}
      {paid && (
        <div className="mt-8 rounded-md bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
          Payment confirmed. We&apos;re preparing your order.
        </div>
      )}

      {/* Summary */}
      <div className="mt-8 rounded-lg border border-neutral-200 bg-white p-5">
        <h2 className="text-base font-semibold text-neutral-900">Order summary</h2>
        <ul className="mt-4 divide-y divide-neutral-100">
          {order.orderItems.map((item) => (
            <li key={item.id} className="flex gap-3 py-3">
              <div className="h-14 w-14 flex-shrink-0 overflow-hidden rounded border bg-neutral-50">
                {item.image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={item.image} alt={item.productName} className="h-full w-full object-cover" />
                ) : null}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-neutral-900">{item.productName}</p>
                <p className="truncate text-xs text-neutral-500">
                  {[item.size, item.color].filter(Boolean).join(" / ") || "—"} × {item.quantity ?? 1}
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
            // Show the pre-discount subtotal so original − discount + delivery
            // reconciles to the total (order.subtotal is already net of discount).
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
              value={order.deliveryCharge > 0 ? formatCurrency(order.deliveryCharge) : "Free"}
            />
          )}
          <div className="flex items-center justify-between border-t border-neutral-100 pt-3 text-base font-semibold">
            <span className="text-neutral-900">Total</span>
            <span className="text-neutral-900">
              {order.totalAmount != null ? formatCurrency(order.totalAmount) : ""}
            </span>
          </div>
        </div>
      </div>

      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-center">
        <Button asChild variant="outline" className="w-full sm:w-auto">
          <Link href={`/account/orders/${order.id}`}>
            View order &amp; tracking
          </Link>
        </Button>
        <Button asChild className="w-full sm:w-auto">
          <Link href="/shop">Continue shopping</Link>
        </Button>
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
