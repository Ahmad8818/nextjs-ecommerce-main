"use client";
import Link from "next/link";
import axios from "axios";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, ShieldAlert, RefreshCw, Pencil, Trash2, Image as ImageIcon, Plus } from "lucide-react";
import Image from "next/image";
import toast from "react-hot-toast";
import formatDate from "@/app/utils/formateDate";
import AdminHeader from "@/components/admin/ui/admin-header";
import AdminBadge from "@/components/admin/ui/admin-badge";
import { Button } from "@/components/ui/button";
import type { StoreCategory } from "@/types";

const TableCategories = () => {
  const queryClient = useQueryClient();

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["category"],
    queryFn: async () => {
      const { data } = await axios.get("/api/categories");
      return (data ?? []) as (StoreCategory & { createdAt?: string })[];
    },
  });

  const deleteCategory = async (id: string) => {
    if (!window.confirm("Delete this category? This cannot be undone.")) return;
    try {
      await axios.delete(`/api/categories/edit/${id}`);
      queryClient.invalidateQueries({ queryKey: ["category"] });
      toast.success("Category deleted");
    } catch (error) {
      // Surface the server's audit-safe 409 message (e.g. "still used by N
      // products") instead of a generic error, so the admin knows what to do.
      const message =
        axios.isAxiosError(error) && error.response?.data?.error
          ? (error.response.data.error as string)
          : "Something went wrong";
      toast.error(message);
    }
  };

  const categories = data ?? [];

  return (
    <div className="space-y-6">
      <AdminHeader
        title="Categories"
        count={isLoading ? undefined : categories.length}
        description="Manage store categories. Categories are independent of billboards."
        actions={
          <Button asChild className="rounded-full font-bold gap-2">
            <Link href="/admin/categories/new">
              <Plus size={16} />
              New Category
            </Link>
          </Button>
        }
      />

      {isLoading ? (
        <div className="flex items-center justify-center py-20 bg-white rounded-2xl border border-neutral-200/80 shadow-subtle">
          <Loader2 className="h-7 w-7 animate-spin text-neutral-900" />
        </div>
      ) : isError ? (
        <div className="flex flex-col items-center gap-3 py-16 rounded-2xl border border-red-200 bg-red-50/50 text-center shadow-subtle p-6">
          <ShieldAlert size={36} className="text-red-500" />
          <p className="text-sm font-semibold text-red-900">Something went wrong loading categories.</p>
          <Button size="sm" variant="outline" onClick={() => refetch()} className="rounded-full gap-2">
            <RefreshCw size={14} /> Retry
          </Button>
        </div>
      ) : categories.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 px-4 rounded-2xl border border-neutral-200/80 bg-white text-center shadow-card space-y-3">
          <p className="text-base font-bold text-neutral-900">No categories yet</p>
          <p className="text-sm text-neutral-500">Add your first category to get started.</p>
          <Button asChild className="mt-1 rounded-full font-bold">
            <Link href="/admin/categories/new">Add Category</Link>
          </Button>
        </div>
      ) : (
        <div className="rounded-2xl border border-neutral-200/80 bg-white shadow-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-neutral-200/80 bg-neutral-50/80 text-[11px] font-bold uppercase tracking-wider text-neutral-500">
                  <th className="py-3.5 px-5">Image</th>
                  <th className="py-3.5 px-5">Name</th>
                  <th className="py-3.5 px-4 text-center">Status</th>
                  <th className="py-3.5 px-4 text-center">Sort</th>
                  <th className="py-3.5 px-4 text-center">Created</th>
                  <th className="py-3.5 px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100 text-sm">
                {categories.map((category) => (
                  <tr key={category.id} className="hover:bg-neutral-50/60 transition-colors group">
                    <td className="py-3 px-5">
                      {category.image ? (
                        <Image
                          src={category.image}
                          alt={category.category}
                          className="rounded-xl border border-neutral-200 object-cover"
                          width={52}
                          height={52}
                        />
                      ) : (
                        <div className="flex h-[52px] w-[52px] items-center justify-center rounded-xl border border-neutral-200 bg-neutral-100">
                          <ImageIcon size={18} className="text-neutral-300" />
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-5">
                      <span className="font-bold text-neutral-900 capitalize">{category.category}</span>
                    </td>
                    <td className="py-3 px-4 text-center">
                      <AdminBadge variant={category.active !== false ? "success" : "neutral"}>
                        {category.active !== false ? "Active" : "Hidden"}
                      </AdminBadge>
                    </td>
                    <td className="py-3 px-4 text-center font-semibold text-neutral-600 tabular-nums">
                      {category.sortOrder ?? 0}
                    </td>
                    <td className="py-3 px-4 text-center text-xs font-medium text-neutral-500 whitespace-nowrap">
                      {category.createdAt ? formatDate(category.createdAt) : "—"}
                    </td>
                    <td className="py-3 px-5 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <Link
                          href={`/admin/categories/edit/${category.id}`}
                          aria-label="Edit category"
                          className="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-900 hover:bg-neutral-100 transition-colors"
                        >
                          <Pencil size={15} />
                        </Link>
                        <button
                          onClick={() => deleteCategory(category.id)}
                          aria-label="Delete category"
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
    </div>
  );
};

export default TableCategories;
