"use client";

import { useEffect, useRef, useState } from "react";
import { useInfiniteQuery } from "@tanstack/react-query";
import { Loader2, PackageSearch, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import ProductCard from "@/components/ui/product-card";
import { getProducts } from "@/lib/apiCalls";
import type { ProductPage } from "@/types";

const PAGE_SIZE = 4;

export default function HomeProductSection() {
  const sectionRef = useRef<HTMLElement | null>(null);
  const sentinelRef = useRef<HTMLDivElement | null>(null);
  const [ready, setReady] = useState(false);

  const query = useInfiniteQuery<ProductPage>({
    queryKey: ["home-products"],
    queryFn: ({ pageParam }) =>
      getProducts({ limit: PAGE_SIZE, cursor: pageParam as string | undefined }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
    enabled: ready,
  });
  const { fetchNextPage, hasNextPage, isFetchingNextPage } = query;

  useEffect(() => {
    const section = sectionRef.current;
    if (!section || ready) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          setReady(true);
          observer.disconnect();
        }
      },
      { rootMargin: "700px 0px" }
    );
    observer.observe(section);
    return () => observer.disconnect();
  }, [ready]);

  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!sentinel || !hasNextPage) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting && !isFetchingNextPage) {
          fetchNextPage();
        }
      },
      { rootMargin: "500px 0px" }
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  const products = query.data?.pages.flatMap((page) => page.items) ?? [];

  return (
    <section ref={sectionRef} aria-labelledby="all-products-title" className="mb-24 mt-6">
      <div className="mb-6 flex items-end justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-neutral-400">Browse the collection</p>
          <h2 id="all-products-title" className="mt-1 text-2xl font-extrabold tracking-tight text-neutral-900 sm:text-3xl">
            Just For You
          </h2>
        </div>
      </div>

      {!ready ? (
        <div className="mx-4 h-24 rounded-2xl border border-neutral-100 bg-neutral-50/60 sm:mx-6 lg:mx-8" aria-hidden="true" />
      ) : query.isLoading ? (
        <div className="grid grid-cols-1 gap-6 bg-neutral-50/60 p-4 sm:grid-cols-2 sm:p-6 lg:grid-cols-4">
          {Array.from({ length: PAGE_SIZE }).map((_, index) => (
            <div key={index} className="space-y-3.5 rounded-2xl border border-neutral-200/60 bg-white p-3.5">
              <div className="aspect-square animate-pulse rounded-xl bg-neutral-100" />
              <div className="h-3.5 w-1/3 animate-pulse rounded bg-neutral-100" />
              <div className="h-4 w-3/4 animate-pulse rounded bg-neutral-100" />
              <div className="h-4 w-1/2 animate-pulse rounded bg-neutral-100" />
            </div>
          ))}
        </div>
      ) : query.isError ? (
        <div className="flex flex-col items-center gap-3 px-4 py-14 text-center">
          <RefreshCw className="text-red-500" size={24} />
          <p className="text-sm text-neutral-600">Could not load products.</p>
          <Button variant="outline" size="sm" onClick={() => query.refetch()}>
            Try again
          </Button>
        </div>
      ) : products.length === 0 ? (
        <div className="flex flex-col items-center gap-3 px-4 py-14 text-center">
          <PackageSearch className="text-neutral-300" size={30} />
          <p className="text-sm text-neutral-500">No products available yet.</p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-6 bg-neutral-50/60 p-4 sm:grid-cols-2 sm:p-6 lg:grid-cols-4">
            {products.map((product) => (
              <ProductCard key={product.id} data={product} />
            ))}
          </div>
          <div ref={sentinelRef} className="h-px w-full" aria-hidden="true" />
          <div className="flex justify-center py-8" aria-live="polite">
            {isFetchingNextPage && (
              <div className="flex items-center gap-2 text-sm text-neutral-500">
                <Loader2 size={16} className="animate-spin" /> Loading more products...
              </div>
            )}
            {!isFetchingNextPage && hasNextPage && (
              <Button variant="outline" size="sm" onClick={() => fetchNextPage()}>
                Load more products
              </Button>
            )}
            {!isFetchingNextPage && !hasNextPage && products.length > PAGE_SIZE && (
              <span className="text-xs font-semibold uppercase tracking-wider text-neutral-400">End of catalog</span>
            )}
          </div>
        </>
      )}
    </section>
  );
}