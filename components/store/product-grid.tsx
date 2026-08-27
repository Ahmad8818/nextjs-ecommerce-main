"use client";

import { useEffect, useRef } from "react";
import { useInfiniteQuery } from "@tanstack/react-query";
import { useSearchParams } from "next/navigation";
import { PackageSearch, RefreshCw, Loader2 } from "lucide-react";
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
  <div className="rounded-2xl border border-neutral-200/60 bg-white p-3.5 space-y-3.5">
    <div className="aspect-square rounded-xl bg-neutral-100 animate-pulse" />
    <div className="h-3.5 w-1/3 bg-neutral-100 rounded animate-pulse" />
    <div className="h-4 w-3/4 bg-neutral-100 rounded animate-pulse" />
    <div className="h-4 w-1/2 bg-neutral-100 rounded animate-pulse" />
  </div>
);

/**
 * Standalone skeleton for Suspense fallbacks. ProductGrid calls
 * useSearchParams(), which requires a Suspense boundary in the parent route
 * (Next 14) — otherwise the whole route deopts to client rendering.
 */
export const ProductGridSkeleton = () => (
  <div className="bg-neutral-50/60 p-4 sm:p-6 rounded-2xl border border-neutral-100">
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
      {Array.from({ length: 6 }).map((_, i) => (
        <SkeletonCard key={i} />
      ))}
    </div>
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
      <div className="bg-neutral-50/60 p-4 sm:p-6 rounded-2xl border border-neutral-100">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {Array.from({ length: 6 }).map((_, i) => (
            <SkeletonCard key={i} />
          ))}
        </div>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="flex flex-col items-center justify-center gap-4 py-20 text-center rounded-2xl border border-neutral-200/80 bg-white p-8 my-6">
        <div className="p-3 rounded-full bg-red-50 text-red-600">
          <RefreshCw size={24} />
        </div>
        <div className="space-y-1">
          <h3 className="text-lg font-bold text-neutral-900">Failed to load catalog</h3>
          <p className="text-sm text-neutral-500 max-w-md">
            {(error as Error)?.message || "An unexpected error occurred while fetching products."}
          </p>
        </div>
        <Button onClick={() => refetch()} className="gap-2">
          <RefreshCw size={16} /> Try again
        </Button>
      </div>
    );
  }

  const items = data?.pages.flatMap((p) => p.items) ?? [];

  if (items.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center rounded-2xl border border-neutral-200/80 bg-white p-8 my-6">
        <div className="p-4 rounded-full bg-neutral-100 text-neutral-400 mb-3">
          <PackageSearch size={32} />
        </div>
        <h3 className="text-lg font-bold text-neutral-900">No items available</h3>
        <p className="text-sm text-neutral-500 max-w-sm mt-1">{emptyMessage}</p>
      </div>
    );
  }

  return (
    <>
      <div className="bg-neutral-50/60 p-4 sm:p-6 rounded-2xl border border-neutral-100">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {items.map((product, index) => (
            <ProductCard key={product.id} data={product} priority={index < 4} />
          ))}
        </div>
      </div>


      <div ref={sentinelRef} className="h-px w-full" aria-hidden />

      <div className="flex justify-center py-10">
        {isFetchingNextPage && (
          <div className="flex items-center gap-2 text-sm font-medium text-neutral-600 bg-white px-4 py-2 rounded-full border border-neutral-200 shadow-sm">
            <Loader2 size={16} className="animate-spin text-neutral-900" />
            <span>Loading more products…</span>
          </div>
        )}
        {!isFetchingNextPage && hasNextPage && (
          <Button variant="outline" size="lg" className="rounded-full px-8" onClick={() => fetchNextPage()}>
            Load more products
          </Button>
        )}
        {!hasNextPage && items.length > PAGE_SIZE && (
          <span className="text-xs font-semibold uppercase tracking-wider text-neutral-400">
            End of catalog
          </span>
        )}
      </div>
    </>
  );
};

export default ProductGrid;

