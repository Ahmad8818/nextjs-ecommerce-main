"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { useQuery, useMutation } from "@tanstack/react-query";
import axios from "axios";
import toast from "react-hot-toast";
import { Loader2, ShieldCheck, ShoppingBag, ArrowRight } from "lucide-react";
import useCart from "@/hooks/use-cart";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { formatCurrency } from "@/lib/currency";
import { apiErrorMessage } from "@/lib/api-error";
import AddressStep, { type AddressSelection } from "./address-step";
import PaymentStep, { type PaymentSelection } from "./payment-step";
import Container from "@/components/ui/container";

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
  totalWeightKg: number | null;
  deliveryRatePerKg: number | null;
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
  const [cartHydrated, setCartHydrated] = useState(false);

  useEffect(() => {
    setCartHydrated(true);
  }, []);

  // Redirect unauthenticated users to sign in (server also enforces this).
  useEffect(() => {
    if (!authLoading && !isAuthenticated) {
      router.replace("/login?redirect=/checkout");
    }
  }, [authLoading, isAuthenticated, router]);

  // Returning from an abandoned checkout attempt.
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
  const keyRef = useRef<{ sig: string; key: string }>({ sig: "", key: "" });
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
      // COD and transfer orders go to the local confirmation page.
      router.push(`/checkout/success?order=${encodeURIComponent(data.orderNumber)}`);
    },
    onError: (err) => {
      toast.error(apiErrorMessage(err, "Could not place your order"));
    },
  });

  if (!cartHydrated || authLoading || !isAuthenticated) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-7 w-7 animate-spin text-neutral-900" />
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <Container>
        <div className="mx-auto flex min-h-[65vh] max-w-xl flex-col items-center justify-center gap-4 px-4 text-center py-16">
          <div className="p-5 rounded-full bg-neutral-100 text-neutral-400">
            <ShoppingBag size={48} />
          </div>
          <h1 className="text-2xl font-extrabold text-neutral-900 tracking-tight">Your checkout cart is empty</h1>
          <p className="text-sm text-neutral-500 max-w-sm">Please add items to your cart before proceeding to checkout.</p>
          <Button asChild size="lg" className="rounded-full gap-2 px-7 mt-2">
            <Link href="/shop">
              <span>Return to Catalog</span>
              <ArrowRight size={18} />
            </Link>
          </Button>
        </div>
      </Container>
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
      : "Free Delivery";

  return (
    <Container>
      <div className="py-8 px-4 sm:px-6 lg:px-8">
        <div className="mb-8 border-b border-neutral-200/80 pb-5">
          <h1 className="text-3xl font-extrabold text-neutral-900 tracking-tight sm:text-4xl">
            Checkout
          </h1>
          <p className="text-sm text-neutral-500 mt-1">Review items, select address &amp; choose payment method</p>
        </div>

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
          {/* Left: address + payment */}
          <div className="space-y-6 lg:col-span-2">
            <AddressStep onChange={setAddress} />
            <PaymentStep
              onChange={setPayment}
              amount={quote ? formatCurrency(quote.total) : "—"}
            />
          </div>

          {/* Right: order summary (server-authoritative totals) */}
          <div className="lg:col-span-1">
            <div className="sticky top-24 rounded-2xl border border-neutral-200/80 bg-white p-6 shadow-card space-y-5">
              <h2 className="text-lg font-bold text-neutral-900 tracking-tight border-b border-neutral-100 pb-3">
                Order Summary ({items.length} {items.length === 1 ? "item" : "items"})
              </h2>

              <ul className="divide-y divide-neutral-100 max-h-[320px] overflow-auto pr-1">
                {items.map((item) => (
                  <li key={item.key} className="flex items-center gap-3.5 py-3">
                    <div className="relative h-14 w-14 flex-shrink-0 overflow-hidden rounded-xl border border-neutral-200/80 bg-neutral-50">
                      {item.image ? (
                        <Image src={item.image} alt={item.title} fill className="object-cover" sizes="56px" />
                      ) : null}
                    </div>
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <p className="truncate text-sm font-semibold text-neutral-900">{item.title}</p>
                      <p className="truncate text-xs text-neutral-500">
                        {[item.sizeName, item.color].filter(Boolean).join(" / ") || "—"} × {item.quantity}
                      </p>
                    </div>
                    <p className="text-sm font-extrabold text-neutral-900">
                      {formatCurrency(item.unitPrice * item.quantity)}
                    </p>
                  </li>
                ))}
              </ul>

              {hasIssues && quote?.issues?.length ? (
                <div className="rounded-xl bg-amber-50 p-3.5 text-xs font-medium text-amber-800 border border-amber-200">
                  {quote.issues[0]}
                </div>
              ) : null}

              <div className="space-y-2.5 border-t border-neutral-100 pt-4 text-sm">
                <Row
                  label="Subtotal"
                  value={quote ? formatCurrency(quote.originalSubtotal) : "—"}
                />
                {quote && quote.discountAmount > 0 && (
                  <Row
                    label="Discount"
                    value={`− ${formatCurrency(quote.discountAmount)}`}
                    valueClass="text-emerald-600 font-semibold"
                  />
                )}
                {quote && quote.totalWeightKg != null && quote.totalWeightKg > 0 && (
                  <div className="flex items-center justify-between text-neutral-600">
                    <span>Total Weight</span>
                    <span className="font-medium text-neutral-900">
                      {quote.totalWeightKg.toFixed(2)} kg
                    </span>
                  </div>
                )}
                <div className="flex items-center justify-between text-neutral-600">
                  <span>Delivery</span>
                  <span className="font-medium text-neutral-900">
                    {quoteLoading ? "…" : deliveryLabel}
                  </span>
                </div>
                <div className="flex items-center justify-between border-t border-neutral-100 pt-3 text-base font-bold">
                  <span className="text-neutral-900">Total Due</span>
                  <span className="text-2xl font-extrabold text-neutral-900 tracking-tight">
                    {quote ? formatCurrency(quote.total) : "—"}
                  </span>
                </div>
              </div>

              <Button
                size="lg"
                className="w-full rounded-full gap-2 py-3.5 text-base shadow-md"
                disabled={!canPlace}
                onClick={() => placeOrder.mutate()}
              >
                {placeOrder.isPending ? (
                  <span className="flex items-center gap-2">
                    <Loader2 className="h-4 w-4 animate-spin" /> Placing Order…
                  </span>
                ) : (
                  "Place Order"
                )}
              </Button>

              {!address?.complete && (
                <p className="text-center text-xs font-medium text-amber-600 bg-amber-50 p-2 rounded-lg">
                  * Select a shipping address to proceed
                </p>
              )}
              {address?.complete && !payment?.complete && (
                <p className="text-center text-xs font-medium text-amber-600 bg-amber-50 p-2 rounded-lg">
                  {payment?.isManual
                    ? "* Enter payer details to proceed"
                    : "* Choose a payment method to proceed"}
                </p>
              )}

              <p className="flex items-center justify-center gap-1.5 text-xs text-neutral-400 text-center pt-2">
                <ShieldCheck className="h-4 w-4 text-neutral-700" />
                Price &amp; stock verified on server
              </p>
            </div>
          </div>
        </div>
      </div>
    </Container>
  );
}

function Row({
  label,
  value,
  valueClass = "text-neutral-900 font-semibold",
}: {
  label: string;
  value: string;
  valueClass?: string;
}) {
  return (
    <div className="flex items-center justify-between text-neutral-600">
      <span>{label}</span>
      <span className={valueClass}>{value}</span>
    </div>
  );
}

