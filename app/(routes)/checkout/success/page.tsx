import { Suspense } from "react";
import type { Metadata } from "next";
import Footer from "@/components/footer";
import SuccessClient from "./_components/success-client";

export const metadata: Metadata = {
  title: "Order confirmed",
};

export default function CheckoutSuccessPage() {
  return (
    <div className="min-h-screen bg-neutral-50">
      <Suspense
        fallback={<div className="flex min-h-[60vh] items-center justify-center" />}
      >
        <SuccessClient />
      </Suspense>
      <Footer />
    </div>
  );
}
