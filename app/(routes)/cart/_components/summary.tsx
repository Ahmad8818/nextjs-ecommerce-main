"use client";

import useCart from "@/hooks/use-cart";
import { Button } from "@/components/ui/button";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { formatCurrency } from "@/lib/currency";
import { useAuth } from "@/hooks/use-auth";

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
    <div className="mt-16 rounded-lg bg-gray-50 px-4 py-6 sm:p-6 lg:col-span-5 lg:mt-0 lg:p-8">
      <h2 className="text-lg font-medium text-gray-900">Order summary</h2>
      <div className="mt-6 space-y-4">
        <div className="flex items-center justify-between">
          <span className="text-sm text-gray-600">
            Subtotal ({itemCount} {itemCount === 1 ? "item" : "items"})
          </span>
          <span className="text-sm font-medium text-gray-900">
            {formatCurrency(subtotal)}
          </span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-sm text-gray-600">Delivery</span>
          <span className="text-sm text-gray-500">Calculated at checkout</span>
        </div>
        <div className="flex items-center justify-between border-t border-gray-200 pt-4">
          <div className="text-base font-medium text-gray-900">Order total</div>
          <p className="text-lg font-semibold text-gray-900">
            {formatCurrency(subtotal)}
          </p>
        </div>
      </div>
      <Button
        disabled={items.length === 0}
        onClick={onCheckout}
        className="w-full mt-6"
      >
        Proceed to Checkout
      </Button>
    </div>
  );
};

export default Summary;
