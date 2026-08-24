"use client";
import * as React from "react";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import Paper from "@mui/material/Paper";
import DeleteIcon from "@mui/icons-material/Delete";
import EditIcon from "@mui/icons-material/Edit";
import { useInfiniteQuery, useQueryClient } from "@tanstack/react-query";
import axios from "axios";
import Spinner from "@/components/Spinner";
import Image from "next/image";
import toast from "react-hot-toast";
import Link from "next/link";
import formatDate from "@/app/utils/formateDate";
import TitleHeader from "@/app/(admin)/_components/title-header";
import { formatCurrency } from "@/lib/currency";
import type { ProductPage, StoreProduct, StockStatus } from "@/types";

const PAGE_SIZE = 24;

const stockChip: Record<StockStatus, string> = {
  IN_STOCK: "bg-green-100 text-green-700",
  LOW_STOCK: "bg-amber-100 text-amber-700",
  OUT_OF_STOCK: "bg-red-100 text-red-700",
};

const stockLabel: Record<StockStatus, string> = {
  IN_STOCK: "In stock",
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
      const params = new URLSearchParams({
        scope: "admin",
        limit: String(PAGE_SIZE),
      });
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
    } catch (error) {
      toast.error("Something went wrong");
    }
  };

  if (isLoading) return <Spinner />;

  if (isError) {
    return (
      <div className="flex flex-col items-center gap-3 py-10">
        <p>Something went wrong loading products.</p>
        <button
          onClick={() => refetch()}
          className="rounded-md bg-neutral-800 px-4 py-2 text-white"
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <>
      <TitleHeader
        title="Products"
        count={products.length}
        description="Manage products, variants and stock for your store"
        url="/admin/products/new"
      />
      {products.length === 0 ? (
        <p className="py-10 text-center text-neutral-500">
          No products yet. Add your first product to get started.
        </p>
      ) : (
        <TableContainer component={Paper}>
          <Table sx={{ minWidth: 650 }} aria-label="products table">
            <TableHead>
              <TableRow>
                <TableCell width={5}>
                  <p className="text-gray-700">Image</p>
                </TableCell>
                <TableCell>
                  <p className="text-gray-700">Name</p>
                </TableCell>
                <TableCell align="center">
                  <p className="text-gray-700">Category</p>
                </TableCell>
                <TableCell align="center">
                  <p className="text-gray-700">Price</p>
                </TableCell>
                <TableCell align="center">
                  <p className="text-gray-700">Stock</p>
                </TableCell>
                <TableCell align="center">
                  <p className="text-gray-700">Featured</p>
                </TableCell>
                <TableCell align="center">
                  <p className="text-gray-700">Status</p>
                </TableCell>
                <TableCell align="center">
                  <p className="text-gray-700">Date</p>
                </TableCell>
                <TableCell align="center">
                  <p className="text-gray-700">Actions</p>
                </TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {products.map((product) => (
                <TableRow
                  key={product.id}
                  sx={{ "&:last-child td, &:last-child th": { border: 0 } }}
                >
                  <TableCell component="th" scope="row">
                    {product.image ? (
                      <Image
                        src={product.image}
                        alt={product.title}
                        className="rounded-sm border object-cover"
                        width={60}
                        height={60}
                      />
                    ) : (
                      <div className="flex h-[60px] w-[60px] items-center justify-center rounded-sm border bg-neutral-100 text-[10px] text-neutral-400">
                        No image
                      </div>
                    )}
                  </TableCell>
                  <TableCell align="left">{product.title}</TableCell>
                  <TableCell align="center">{product.category}</TableCell>
                  <TableCell align="center">
                    {formatCurrency(product.effectivePrice)}
                    {product.onSale && (
                      <span className="ml-1 text-xs text-neutral-400 line-through">
                        {formatCurrency(product.price)}
                      </span>
                    )}
                  </TableCell>
                  <TableCell align="center">
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-medium ${stockChip[product.stockStatus]}`}
                    >
                      {stockLabel[product.stockStatus]}
                      {product.hasVariants ? ` · ${product.totalStock}` : ""}
                    </span>
                  </TableCell>
                  <TableCell align="center">
                    {product.featured ? "Yes" : "No"}
                  </TableCell>
                  <TableCell align="center">
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                        product.active
                          ? "bg-green-100 text-green-700"
                          : "bg-neutral-200 text-neutral-600"
                      }`}
                    >
                      {product.active ? "Active" : "Hidden"}
                    </span>
                  </TableCell>
                  <TableCell align="center">
                    <p>{formatDate(product.createdAt)}</p>
                  </TableCell>
                  <TableCell align="center">
                    <button
                      onClick={() => deleteProduct(product.id)}
                      aria-label="Delete product"
                    >
                      <DeleteIcon className="text-red-600" />
                    </button>
                    <Link
                      href={`/admin/products/${product.id}`}
                      aria-label="Edit product"
                    >
                      <EditIcon />
                    </Link>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}

      {hasNextPage && (
        <div className="mt-4 flex justify-center">
          <button
            onClick={() => fetchNextPage()}
            disabled={isFetchingNextPage}
            className="rounded-md bg-neutral-800 px-6 py-2 text-white disabled:opacity-50"
          >
            {isFetchingNextPage ? "Loading…" : "Load more"}
          </button>
        </div>
      )}
    </>
  );
}
