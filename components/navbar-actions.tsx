"use client";

import { useRouter } from "next/navigation";
import { ShoppingBag } from "lucide-react";
import useCart from "@/hooks/use-cart";
import { useEffect, useState } from "react";

const NavbarActions = () => {
  const [isMounted, setIsMounted] = useState(false);

  useEffect(() => {
    setIsMounted(true);
  }, []);

  const router = useRouter();
  const cart = useCart();

  if (!isMounted) {
    return (
      <div className="flex items-center">
        <div className="h-10 w-10 rounded-full bg-neutral-100 animate-pulse" />
      </div>
    );
  }

  const shopCount = cart?.items?.reduce((acc, item) => acc + item.quantity, 0) || 0;

  return (
    <div className="flex items-center">
      <button
        onClick={() => router.push("/cart")}
        aria-label={`Shopping cart with ${shopCount} items`}
        className="relative flex items-center justify-center p-2 rounded-full text-neutral-700 hover:text-black hover:bg-neutral-100 transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-950"
      >
        <ShoppingBag className="h-5 w-5" />
        {shopCount > 0 && (
          <span className="absolute -top-1 -right-1 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-neutral-900 px-1 text-[11px] font-bold text-white shadow-sm animate-fade-in">
            {shopCount > 99 ? "99+" : shopCount}
          </span>
        )}
      </button>
    </div>
  );
};

export default NavbarActions;

