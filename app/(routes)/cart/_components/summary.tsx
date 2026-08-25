"use client";

import useCart from "@/hooks/use-cart";
import { Button } from "@/components/ui/button";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { formatCurrency } from "@/lib/currency";
import { useAuth } from "@/hooks/use-auth";
import { ArrowRight, ShieldCheck } from "lucide-react";

/**
 * Order summary. Totals are a client-side DISPLAY snapshot only — the real
 * checkout (Phase 3, /checkout) re-computes authoritative totals + delivery
 * server-side and drives payment; order confirmation lives at /checkout/success.
 * Identity comes from OUR session (useAuth), never Clerk.
 */
const Summary = () => {
  const router = useRouter();
  const { isAuthenticated } = useAuth();

  const items = useCart((state) => state.items);

  const subtotal = items.reduce(
    (total, item) => total + item.unitPrice * item.quantity,
    0
  );
  const itemCount = items.reduce((n, item) => n + item.quantity, 0);

  const onCheckout = () => {
    if (!isAuthenticated) {
      toast.error("Please sign in to continue.");
      router.push("/login");
      return;
    }
    // Full checkout (addresses, delivery, payment) is Phase 3.
    router.push("/checkout");
  };

  return (
    <div className="mt-10 lg:mt-0 lg:col-span-5">
      <div className="rounded-2xl border border-neutral-200/80 bg-white p-6 sm:p-8 shadow-card space-y-6 sticky top-24">
        <h2 className="text-xl font-bold text-neutral-900 tracking-tight">Order summary</h2>
        
        <div className="space-y-3.5 text-sm">
          <div className="flex items-center justify-between text-neutral-600">
            <span>
              Subtotal ({itemCount} {itemCount === 1 ? "item" : "items"})
            </span>
            <span className="font-semibold text-neutral-900">
              {formatCurrency(subtotal)}
            </span>
          </div>
          
          <div className="flex items-center justify-between text-neutral-600">
            <span>Delivery charge</span>
            <span className="text-xs text-neutral-400 font-medium bg-neutral-100 px-2.5 py-1 rounded-full">
              Calculated at checkout
            </span>
          </div>

          <div className="flex items-center justify-between border-t border-neutral-200/80 pt-4 text-base">
            <span className="font-bold text-neutral-900">Estimated Total</span>
            <span className="text-2xl font-extrabold text-neutral-900 tracking-tight">
              {formatCurrency(subtotal)}
            </span>
          </div>
        </div>

        <Button
          size="lg"
          disabled={items.length === 0}
          onClick={onCheckout}
          className="w-full rounded-full gap-2 text-base shadow-md py-3.5"
        >
          <span>Proceed to Checkout</span>
          <ArrowRight size={18} />
        </Button>

        <p className="flex items-center justify-center gap-1.5 text-xs text-neutral-400 text-center">
          <ShieldCheck size={14} />
          Guaranteed safe &amp; secure checkout
        </p>
      </div>
    </div>
  );
};

export default Summary;

