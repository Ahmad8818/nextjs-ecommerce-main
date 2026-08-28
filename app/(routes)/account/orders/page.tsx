"use client";

import Link from "next/link";
import { useInfiniteQuery } from "@tanstack/react-query";
import axios from "axios";
import { Loader2, Package } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatCurrency } from "@/lib/currency";
import StatusBadge from "@/components/orders/status-badge";
import type { ClientOrder } from "@/components/orders/types";

interface OrdersPage {
  items: ClientOrder[];
  nextCursor: string | null;
  hasMore: boolean;
}

export default function OrdersPage() {
  const { data, isLoading, isError, refetch, fetchNextPage, hasNextPage, isFetchingNextPage } =
    useInfiniteQuery({
      queryKey: ["account", "orders"],
      initialPageParam: undefined as string | undefined,
      queryFn: async ({ pageParam }) => {
        const res = await axios.get<OrdersPage>("/api/account/orders", {
          params: { limit: 10, ...(pageParam ? { cursor: pageParam } : {}) },
        });
        return res.data;
      },
      getNextPageParam: (last) => last.nextCursor ?? undefined,
    });

  const orders = data?.pages.flatMap((p) => p.items) ?? [];

  return (
    <div className="rounded-lg border border-neutral-200 bg-white p-6">
      <h2 className="text-lg font-semibold text-neutral-900">Order history</h2>
      <p className="mt-1 text-sm text-neutral-500">Track and manage your orders.</p>

      <div className="mt-6 space-y-3">
        {isLoading ? (
          <div className="flex items-center gap-2 py-10 text-sm text-neutral-500">
            <Loader2 className="h-4 w-4 animate-spin" /> Loading your orders…
          </div>
        ) : isError ? (
          <div className="flex items-center justify-between rounded-md bg-red-50 px-3 py-2 text-sm text-red-600">
            <span>Could not load your orders.</span>
            <button className="font-medium underline" onClick={() => refetch()}>
              Retry
            </button>
          </div>
        ) : orders.length === 0 ? (
          <div className="flex flex-col items-center gap-2 rounded-md border border-dashed border-neutral-200 py-12 text-center">
            <Package className="h-7 w-7 text-neutral-300" />
            <p className="text-sm text-neutral-500">You haven&apos;t placed any orders yet.</p>
            <Button asChild size="sm" variant="outline">
              <Link href="/shop">
                Start shopping
              </Link>
            </Button>
          </div>
        ) : (
          <>
            {orders.map((o) => {
              const count = o.orderItems?.length ?? 0;
              return (
                <Link
                  key={o.id}
                  href={`/account/orders/${o.id}`}
                  className="flex items-center justify-between gap-4 rounded-md border border-neutral-200 p-4 transition-colors hover:border-neutral-300 hover:bg-neutral-50"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium text-neutral-900">{o.orderNumber ?? o.id}</span>
                      <StatusBadge status={o.orderStatus} />
                    </div>
                    <p className="mt-1 text-sm text-neutral-500">
                      {new Date(o.createdAt).toLocaleDateString("en-US", { timeZone: "UTC" })} · {count} item
                      {count === 1 ? "" : "s"}
                    </p>
                  </div>
                  <div className="flex-shrink-0 text-right">
                    <p className="font-semibold text-neutral-900">
                      {o.totalAmount != null ? formatCurrency(o.totalAmount) : "—"}
                    </p>
                    <span className="text-xs text-neutral-400">View details →</span>
                  </div>
                </Link>
              );
            })}

            {hasNextPage && (
              <div className="pt-2 text-center">
                <Button
                  variant="outline"
                  onClick={() => fetchNextPage()}
                  disabled={isFetchingNextPage}
                >
                  {isFetchingNextPage ? (
                    <span className="flex items-center gap-2">
                      <Loader2 className="h-4 w-4 animate-spin" /> Loading…
                    </span>
                  ) : (
                    "Load more"
                  )}
                </Button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
