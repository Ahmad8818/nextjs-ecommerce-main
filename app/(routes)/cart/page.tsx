"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ShoppingBag, ArrowRight } from "lucide-react";

import useCart from "@/hooks/use-cart";
import CartItem from "./_components/cart-item";
import Footer from "@/components/footer";
import Summary from "./_components/summary";
import Container from "@/components/ui/container";
import { Button } from "@/components/ui/button";

const CartPage = () => {
  const [isMounted, setIsMounted] = useState(false);
  const cart = useCart();

  useEffect(() => {
    setIsMounted(true);
  }, []);

  if (!isMounted) {
    return null;
  }

  return (
    <div className="bg-neutral-50/50 min-h-screen">
      <Container>
        <div className="px-4 py-8 sm:px-6 lg:px-8">
          <h1 className="text-3xl font-extrabold text-neutral-900 tracking-tight sm:text-4xl">
            Shopping Cart
          </h1>

          {cart.items.length === 0 ? (
            <div className="flex flex-col items-center justify-center my-12 py-16 px-4 rounded-3xl border border-neutral-200/80 bg-white text-center shadow-card max-w-2xl mx-auto space-y-4">
              <div className="p-5 rounded-full bg-neutral-100 text-neutral-400">
                <ShoppingBag size={48} />
              </div>
              <div className="space-y-1">
                <h2 className="text-xl font-bold text-neutral-900">Your cart is currently empty</h2>
                <p className="text-sm text-neutral-500 max-w-sm">
                  Looks like you haven&apos;t added any items to your shopping cart yet.
                </p>
              </div>
              <div className="pt-2">
                <Button asChild size="lg" className="rounded-full gap-2 px-7">
                  <Link href="/shop">
                    <span>Explore Products</span>
                    <ArrowRight size={18} />
                  </Link>
                </Button>
              </div>
            </div>
          ) : (
            <div className="mt-8 lg:grid lg:grid-cols-12 lg:items-start gap-x-12">
              <div className="lg:col-span-7">
                <ul className="divide-y divide-neutral-200/80 rounded-2xl border border-neutral-200/80 bg-white px-4 sm:px-6 shadow-subtle">
                  {cart.items.map((item) => (
                    <CartItem key={item.key} data={item} />
                  ))}
                </ul>
              </div>
              <Summary />
            </div>
          )}
        </div>
      </Container>
      <Footer />
    </div>
  );
};

export default CartPage;

