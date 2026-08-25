"use client";

import { useEffect, useRef } from "react";
import { useInfiniteQuery } from "@tanstack/react-query";
import { useSearchParams } from "next/navigation";
import ProductCard from "@/components/ui/product-card";
import { Button } from "@/components/ui/button";
import { getCategoryProducts, getProducts } from "@/lib/apiCalls";
import type { ProductPage } from "@/types";

interface ProductGridProps {
  /** When set, list within a single category (by name). */
  category?: string;
  featured?: boolean;
  dealsOnly?: boolean;
  emptyMessage?: string;
}

const PAGE_SIZE = 12;

const SkeletonCard = () => (
  <div className="rounded-xl border p-3 space-y-4">
    <div className="aspect-square rounded-xl bg-gray-100 animate-pulse" />
    <div className="h-4 w-2/3 bg-gray-100 rounded animate-pulse" />
    <div className="h-4 w-1/3 bg-gray-100 rounded animate-pulse" />
  </div>
);

/**
 * Standalone skeleton for Suspense fallbacks. ProductGrid calls
 * useSearchParams(), which requires a Suspense boundary in the parent route
 * (Next 14) — otherwise the whole route deopts to client rendering.
 */
export const ProductGridSkeleton = () => (
  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
    {Array.from({ length: 6 }).map((_, i) => (
      <SkeletonCard key={i} />
    ))}
  </div>
);

const ProductGrid: React.FC<ProductGridProps> = ({
  category,
  featured,
  dealsOnly,
  emptyMessage = "No products found.",
}) => {
  const searchParams = useSearchParams();
  const q = searchParams.get("q") || undefined;
  const sort = searchParams.get("sort") || undefined;
  const minPrice = searchParams.get("minPrice") || undefined;
  const maxPrice = searchParams.get("maxPrice") || undefined;

  const baseParams = {
    limit: PAGE_SIZE,
    q,
    sort,
    minPrice: minPrice ? Number(minPrice) : undefined,
    maxPrice: maxPrice ? Number(maxPrice) : undefined,
    featured,
    dealsOnly,
  };

  const {
    data,
    error,
    isLoading,
    isError,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    refetch,
  } = useInfiniteQuery<ProductPage>({
    queryKey: ["products", { category, ...baseParams }],
    queryFn: ({ pageParam }) => {
      const params = { ...baseParams, cursor: pageParam as string | undefined };
      return category ? getCategoryProducts(category, params) : getProducts(params);
    },
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
  });

  const sentinelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const node = sentinelRef.current;
    if (!node || !hasNextPage) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting && !isFetchingNextPage) {
          fetchNextPage();
        }
      },
      { rootMargin: "600px 0px" }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {Array.from({ length: 6 }).map((_, i) => (
          <SkeletonCard key={i} />
        ))}
      </div>
    );
  }

  if (isError) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 py-20 text-center">
        <p className="text-neutral-600">
          {(error as Error)?.message || "Failed to load products."}
        </p>
        <Button onClick={() => refetch()}>Try again</Button>
      </div>
    );
  }

  const items = data?.pages.flatMap((p) => p.items) ?? [];

  if (items.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-center">
        <p className="text-lg font-serif text-neutral-600">{emptyMessage}</p>
      </div>
    );
  }

  return (
    <>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {items.map((product, index) => (
          <ProductCard key={product.id} data={product} priority={index < 3} />
        ))}
      </div>

      <div ref={sentinelRef} className="h-px w-full" aria-hidden />

      <div className="flex justify-center py-8">
        {isFetchingNextPage && (
          <span className="text-sm text-neutral-500">Loading more…</span>
        )}
        {!isFetchingNextPage && hasNextPage && (
          <Button variant="outline" onClick={() => fetchNextPage()}>
            Load more
          </Button>
        )}
        {!hasNextPage && items.length > PAGE_SIZE && (
          <span className="text-sm text-neutral-400">You&apos;ve reached the end.</span>
        )}
      </div>
    </>
  );
};

export default ProductGrid;
