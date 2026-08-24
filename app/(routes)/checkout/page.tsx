import { Suspense } from "react";
import Footer from "@/components/footer";
import CheckoutClient from "./_components/checkout-client";

export const metadata = { title: "Checkout" };

/**
 * Checkout (Phase 3). Server prices the cart, resolves delivery, reserves stock
 * and drives Stripe (hosted) or manual payment — the client only gathers intent
 * (which address / method) and renders server-computed totals. Auth is enforced
 * both here (redirect) and server-side on every /api/checkout* call.
 */
export default function CheckoutPage() {
  return (
    <div className="min-h-screen bg-neutral-50">
      <Suspense fallback={null}>
        <CheckoutClient />
      </Suspense>
      <Footer />
    </div>
  );
}
