"use client";
import * as React from "react";
import Link from "next/link";
import { useInfiniteQuery, useQueryClient } from "@tanstack/react-query";
import axios from "axios";
import Image from "next/image";
import toast from "react-hot-toast";
import { Loader2, ShieldAlert, RefreshCw, Pencil, Trash2, Package, Star, Eye, EyeOff, Plus } from "lucide-react";
import formatDate from "@/app/utils/formateDate";
import AdminHeader from "@/components/admin/ui/admin-header";
import AdminBadge from "@/components/admin/ui/admin-badge";
import { Button } from "@/components/ui/button";
import { formatCurrency } from "@/lib/currency";
import type { ProductPage, StoreProduct, StockStatus } from "@/types";

const PAGE_SIZE = 24;

const stockVariant: Record<StockStatus, "success" | "warning" | "danger"> = {
  IN_STOCK: "success",
  LOW_STOCK: "warning",
  OUT_OF_STOCK: "danger",
};

const stockLabel: Record<StockStatus, string> = {
  IN_STOCK: "In Stock",
  LOW_STOCK: "Low",
  OUT_OF_STOCK: "Out",
};

export default function ProductTable() {
  const queryClient = useQueryClient();

  const {
    data,
    isLoading,
    isError,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    refetch,
  } = useInfiniteQuery({
    queryKey: ["admin-products"],
    initialPageParam: undefined as string | undefined,
    queryFn: async ({ pageParam }) => {
      const params = new URLSearchParams({ scope: "admin", limit: String(PAGE_SIZE) });
      if (pageParam) params.set("cursor", pageParam);
      const { data } = await axios.get(`/api/product?${params.toString()}`);
      return data as ProductPage;
    },
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
  });

  const products: StoreProduct[] = data?.pages.flatMap((p) => p.items) ?? [];

  const deleteProduct = async (id: string) => {
    if (!window.confirm("Delete this product? This cannot be undone.")) return;
    try {
      await axios.delete(`/api/product/${id}`);
      queryClient.invalidateQueries({ queryKey: ["admin-products"] });
      toast.success("Product deleted");
    } catch {
      toast.error("Something went wrong");
    }
  };

  return (
    <div className="space-y-6">
      <AdminHeader
        title="Products"
        count={isLoading ? undefined : products.length}
        description="Manage products, variants and stock for your store"
        actions={
          <Button asChild className="rounded-full font-bold gap-2">
            <Link href="/admin/products/new">
              <Plus size={16} />
              New Product
            </Link>
          </Button>
        }
      />

      {isLoading ? (
        <div className="flex items-center justify-center py-20 bg-white rounded-2xl border border-neutral-200/80 shadow-subtle">
          <Loader2 className="h-7 w-7 animate-spin text-neutral-900" />
        </div>
      ) : isError ? (
        <div className="flex flex-col items-center gap-4 py-16 rounded-2xl border border-red-200 bg-red-50/50 text-center shadow-subtle p-6">
          <ShieldAlert size={36} className="text-red-500" />
          <p className="text-sm font-semibold text-red-900">Something went wrong loading products.</p>
          <Button size="sm" variant="outline" onClick={() => refetch()} className="rounded-full gap-2">
            <RefreshCw size={14} /> Retry
          </Button>
        </div>
      ) : products.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 px-4 rounded-2xl border border-neutral-200/80 bg-white text-center shadow-card space-y-3">
          <Package size={40} className="text-neutral-300" />
          <p className="text-base font-bold text-neutral-900">No products yet</p>
          <p className="text-sm text-neutral-500">Add your first product to get started.</p>
          <Button asChild className="mt-1 rounded-full font-bold">
            <Link href="/admin/products/new">Add First Product</Link>
          </Button>
        </div>
      ) : (
        <div className="rounded-2xl border border-neutral-200/80 bg-white shadow-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-neutral-200/80 bg-neutral-50/80 text-[11px] font-bold uppercase tracking-wider text-neutral-500">
                  <th className="py-3.5 px-4 sm:px-5">Image</th>
                  <th className="py-3.5 px-4 sm:px-5">Product</th>
                  <th className="py-3.5 px-4 text-center">Category</th>
                  <th className="py-3.5 px-4 text-right">Price</th>
                  <th className="py-3.5 px-4 text-center">Stock</th>
                  <th className="py-3.5 px-4 text-center">Featured</th>
                  <th className="py-3.5 px-4 text-center">Status</th>
                  <th className="py-3.5 px-4 text-center">Added</th>
                  <th className="py-3.5 px-4 sm:px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100 text-sm">
                {products.map((product) => (
                  <tr key={product.id} className="hover:bg-neutral-50/60 transition-colors group">
                    <td className="py-3 px-4 sm:px-5">
                      {product.image ? (
                        <Image
                          src={product.image}
                          alt={product.title}
                          className="rounded-xl border border-neutral-200 object-cover"
                          width={52}
                          height={52}
                        />
                      ) : (
                        <div className="flex h-[52px] w-[52px] items-center justify-center rounded-xl border border-neutral-200 bg-neutral-100">
                          <Package size={18} className="text-neutral-300" />
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4 sm:px-5">
                      <p className="font-bold text-neutral-900 max-w-[200px] truncate">{product.title}</p>
                    </td>
                    <td className="py-3 px-4 text-center">
                      <span className="text-xs font-semibold text-neutral-600 bg-neutral-100 px-2.5 py-1 rounded-full">
                        {product.category}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <span className="font-extrabold text-neutral-900 tabular-nums">
                        {formatCurrency(product.effectivePrice)}
                      </span>
                      {product.onSale && (
                        <span className="ml-1.5 text-xs text-neutral-400 line-through tabular-nums">
                          {formatCurrency(product.price)}
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-center">
                      <AdminBadge variant={stockVariant[product.stockStatus]}>
                        {stockLabel[product.stockStatus]}
                        {product.hasVariants ? ` · ${product.totalStock}` : ""}
                      </AdminBadge>
                    </td>
                    <td className="py-3 px-4 text-center">
                      {product.featured ? (
                        <div className="inline-flex items-center gap-1 text-amber-600">
                          <Star size={14} className="fill-amber-500" />
                          <span className="text-xs font-bold">Yes</span>
                        </div>
                      ) : (
                        <span className="text-xs font-medium text-neutral-400">—</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-center">
                      <AdminBadge variant={product.active ? "success" : "neutral"}>
                        <span className="flex items-center gap-1">
                          {product.active ? <Eye size={11} /> : <EyeOff size={11} />}
                          {product.active ? "Active" : "Hidden"}
                        </span>
                      </AdminBadge>
                    </td>
                    <td className="py-3 px-4 text-center text-xs font-medium text-neutral-500 whitespace-nowrap">
                      {formatDate(product.createdAt)}
                    </td>
                    <td className="py-3 px-4 sm:px-5 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <Link
                          href={`/admin/products/${product.id}`}
                          aria-label="Edit product"
                          className="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-900 hover:bg-neutral-100 transition-colors"
                        >
                          <Pencil size={15} />
                        </Link>
                        <button
                          onClick={() => deleteProduct(product.id)}
                          aria-label="Delete product"
                          className="p-1.5 rounded-lg text-neutral-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {hasNextPage && (
        <div className="flex justify-center pt-2">
          <Button
            size="lg"
            onClick={() => fetchNextPage()}
            disabled={isFetchingNextPage}
            className="rounded-full gap-2 px-8 font-bold shadow-md"
          >
            {isFetchingNextPage ? <Loader2 className="h-4 w-4 animate-spin" /> : <span>Load More Products</span>}
          </Button>
        </div>
      )}
    </div>
  );
}
