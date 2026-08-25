"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { useQuery, useMutation } from "@tanstack/react-query";
import axios from "axios";
import toast from "react-hot-toast";
import { Loader2, ShieldCheck } from "lucide-react";
import useCart from "@/hooks/use-cart";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { formatCurrency } from "@/lib/currency";
import { apiErrorMessage } from "@/lib/api-error";
import AddressStep, { type AddressSelection } from "./address-step";
import PaymentStep, { type PaymentSelection } from "./payment-step";

interface QuoteResponse {
  currency: string;
  subtotal: number;
  originalSubtotal: number;
  discountAmount: number;
  itemCount: number;
  valid: boolean;
  issues: string[];
  deliveryCharge: number | null;
  deliveryConfigured: boolean;
  total: number;
  needsAddress: boolean;
}

interface PlaceOrderResponse {
  orderId: string;
  orderNumber: string;
  method: string;
  manual: boolean;
  redirectUrl: string | null;
}

function genKey(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `k-${Date.now()}-${Math.floor(Math.random() * 1e9)}`;
}

export default function CheckoutClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { isAuthenticated, isLoading: authLoading } = useAuth();
  const items = useCart((s) => s.items);

  const [address, setAddress] = useState<AddressSelection | null>(null);
  const [payment, setPayment] = useState<PaymentSelection | null>(null);

  // Redirect unauthenticated users to sign in (server also enforces this).
  useEffect(() => {
    if (!authLoading && !isAuthenticated) {
      router.replace("/login?redirect=/checkout");
    }
  }, [authLoading, isAuthenticated, router]);

  // Returning from an abandoned Stripe session (cancel_url=/checkout?canceled=1).
  useEffect(() => {
    if (searchParams.get("canceled")) {
      toast.error("Payment canceled — your cart is still here.");
    }
  }, [searchParams]);

  const cartItems = useMemo(
    () => items.map((i) => ({ variantId: i.variantId, quantity: i.quantity })),
    [items]
  );
  const cartSignature = useMemo(
    () => items.map((i) => `${i.variantId}:${i.quantity}`).join("|"),
    [items]
  );

  // Idempotency key: stable per cart-intent. Changing the cart is a new intent
  // (new key); double-clicking Place Order reuses it (server dedups).
  const keyRef = useRef<{ sig: string; key: string }>({ sig: cartSignature, key: genKey() });
  if (keyRef.current.sig !== cartSignature) {
    keyRef.current = { sig: cartSignature, key: genKey() };
  }
  const idempotencyKey = keyRef.current.key;

  const region = address?.region ?? null;

  // Server-authoritative quote (totals + delivery). Recomputes on address change.
  const { data: quote, isFetching: quoteLoading } = useQuery({
    queryKey: [
      "checkout-preview",
      cartSignature,
      address?.addressId ?? "",
      region?.country ?? "",
      region?.city ?? "",
    ],
    enabled: items.length > 0 && !authLoading && isAuthenticated,
    queryFn: async () => {
      const body: Record<string, unknown> = { items: cartItems };
      if (address?.addressId) body.addressId = address.addressId;
      else if (region) body.region = region;
      const res = await axios.post<QuoteResponse>("/api/checkout/preview", body);
      return res.data;
    },
  });

  const placeOrder = useMutation({
    mutationFn: async () => {
      const body: Record<string, unknown> = {
        items: cartItems,
        paymentMethodId: payment?.methodId,
        idempotencyKey,
        saveAddress: address?.saveAddress ?? false,
      };
      if (address?.addressId) body.addressId = address.addressId;
      else if (address?.address) body.address = address.address;
      if (payment?.isManual) {
        body.payerName = payment.payerName;
        body.payerPhone = payment.payerPhone;
        if (payment.reference) body.reference = payment.reference;
      }
      const res = await axios.post<PlaceOrderResponse>("/api/checkout", body);
      return res.data;
    },
    onSuccess: (data) => {
      if (!data.manual && data.redirectUrl) {
        // Stripe → hand off to hosted Checkout (cart cleared on return).
        window.location.href = data.redirectUrl;
        return;
      }
      // Manual → order placed (PENDING); go to confirmation + proof upload.
      router.push(`/checkout/success?order=${encodeURIComponent(data.orderNumber)}`);
    },
    onError: (err) => {
      toast.error(apiErrorMessage(err, "Could not place your order"));
    },
  });

  if (authLoading || !isAuthenticated) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-neutral-400" />
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="mx-auto flex min-h-[60vh] max-w-3xl flex-col items-center justify-center gap-3 px-4 text-center">
        <h1 className="text-2xl font-bold text-neutral-900">Your cart is empty</h1>
        <p className="text-neutral-500">Add some items before checking out.</p>
        <Link href="/shop">
          <Button>Continue shopping</Button>
        </Link>
      </div>
    );
  }

  const hasIssues = quote ? !quote.valid : false;
  const canPlace =
    Boolean(address?.complete) &&
    Boolean(payment?.complete) &&
    !hasIssues &&
    !placeOrder.isPending &&
    items.length > 0;

  const deliveryLabel =
    !quote || quote.needsAddress
      ? "Calculated after address"
      : quote.deliveryCharge && quote.deliveryCharge > 0
      ? formatCurrency(quote.deliveryCharge)
      : "Free";

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      <h1 className="mb-6 text-2xl font-bold text-neutral-900 sm:text-3xl">Checkout</h1>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Left: address + payment */}
        <div className="space-y-6 lg:col-span-2">
          <AddressStep onChange={setAddress} />
          <PaymentStep onChange={setPayment} />
        </div>

        {/* Right: order summary (server-authoritative totals) */}
        <div className="lg:col-span-1">
          <div className="sticky top-24 rounded-lg border border-neutral-200 bg-white p-5">
            <h2 className="text-base font-semibold text-neutral-900">Order summary</h2>

            <ul className="mt-4 divide-y divide-neutral-100">
              {items.map((item) => (
                <li key={item.key} className="flex gap-3 py-3">
                  <div className="h-14 w-14 flex-shrink-0 overflow-hidden rounded border bg-neutral-50">
                    {item.image ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={item.image} alt={item.title} className="h-full w-full object-cover" />
                    ) : null}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-neutral-900">{item.title}</p>
                    <p className="truncate text-xs text-neutral-500">
                      {[item.sizeName, item.color].filter(Boolean).join(" / ") || "—"} × {item.quantity}
                    </p>
                  </div>
                  <p className="text-sm font-medium text-neutral-900">
                    {formatCurrency(item.unitPrice * item.quantity)}
                  </p>
                </li>
              ))}
            </ul>

            {hasIssues && quote?.issues?.length ? (
              <div className="mt-3 rounded-md bg-amber-50 px-3 py-2 text-xs text-amber-700">
                {quote.issues[0]}
              </div>
            ) : null}

            <div className="mt-4 space-y-2 border-t border-neutral-100 pt-4 text-sm">
              {/* When a discount line is shown, Subtotal must be the pre-discount
                  (original) amount so the column reconciles: original − discount
                  + delivery = total. originalSubtotal === subtotal when nothing
                  is discounted, so this is correct in both cases. */}
              <Row
                label="Subtotal"
                value={quote ? formatCurrency(quote.originalSubtotal) : "—"}
              />
              {quote && quote.discountAmount > 0 && (
                <Row
                  label="Discount"
                  value={`− ${formatCurrency(quote.discountAmount)}`}
                  valueClass="text-emerald-600"
                />
              )}
              <div className="flex items-center justify-between">
                <span className="text-neutral-600">Delivery</span>
                <span className="text-neutral-900">
                  {quoteLoading ? "…" : deliveryLabel}
                </span>
              </div>
              <div className="flex items-center justify-between border-t border-neutral-100 pt-3 text-base font-semibold">
                <span className="text-neutral-900">Total</span>
                <span className="text-neutral-900">
                  {quote ? formatCurrency(quote.total) : "—"}
                </span>
              </div>
            </div>

            <Button className="mt-5 w-full" disabled={!canPlace} onClick={() => placeOrder.mutate()}>
              {placeOrder.isPending ? (
                <span className="flex items-center gap-2">
                  <Loader2 className="h-4 w-4 animate-spin" /> Placing order…
                </span>
              ) : payment?.type === "STRIPE" ? (
                "Pay now"
              ) : (
                "Place order"
              )}
            </Button>

            {!address?.complete && (
              <p className="mt-2 text-center text-xs text-neutral-400">
                Add a shipping address to continue
              </p>
            )}
            {address?.complete && !payment?.complete && (
              <p className="mt-2 text-center text-xs text-neutral-400">
                {payment?.isManual
                  ? "Enter payer name and phone to continue"
                  : "Select a payment method to continue"}
              </p>
            )}

            <p className="mt-4 flex items-center justify-center gap-1.5 text-xs text-neutral-400">
              <ShieldCheck className="h-3.5 w-3.5" />
              Prices &amp; totals are calculated securely on our server.
            </p>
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
