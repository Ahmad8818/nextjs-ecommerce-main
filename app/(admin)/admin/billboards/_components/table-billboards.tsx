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
import type { StoreBillboard, StoreCategory } from "@/types";

const TableBillboards = () => {
  const queryClient = useQueryClient();

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["billboards"],
    queryFn: async () => {
      const [billboards, categories] = await Promise.all([
        axios.get("/api/billboards"),
        axios.get("/api/categories"),
      ]);
      return {
        billboards: (billboards.data ?? []) as StoreBillboard[],
        categories: (categories.data ?? []) as StoreCategory[],
      };
    },
  });

  const deleteBillboard = async (id: string) => {
    if (!window.confirm("Delete this billboard? This cannot be undone.")) return;
    try {
      await axios.delete(`/api/billboards/edit/${id}`);
      queryClient.invalidateQueries({ queryKey: ["billboards"] });
      toast.success("Billboard deleted");
    } catch {
      toast.error("Something went wrong");
    }
  };

  const billboards = data?.billboards ?? [];
  const categoryName = new Map(
    (data?.categories ?? []).map((c) => [c.id, c.category])
  );

  return (
    <div className="space-y-6">
      <AdminHeader
        title="Billboards"
        count={isLoading ? undefined : billboards.length}
        description="Hero slides for the home page. Each billboard links to a category."
        actions={
          <Button asChild className="rounded-full font-bold gap-2">
            <Link href="/admin/billboards/new">
              <Plus size={16} />
              New Billboard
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
          <p className="text-sm font-semibold text-red-900">Something went wrong loading billboards.</p>
          <Button size="sm" variant="outline" onClick={() => refetch()} className="rounded-full gap-2">
            <RefreshCw size={14} /> Retry
          </Button>
        </div>
      ) : billboards.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 px-4 rounded-2xl border border-neutral-200/80 bg-white text-center shadow-card space-y-3">
          <p className="text-base font-bold text-neutral-900">No billboards yet</p>
          <p className="text-sm text-neutral-500">Add one to build your home hero slider.</p>
          <Button asChild className="mt-1 rounded-full font-bold">
            <Link href="/admin/billboards/new">Add Billboard</Link>
          </Button>
        </div>
      ) : (
        <div className="rounded-2xl border border-neutral-200/80 bg-white shadow-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-neutral-200/80 bg-neutral-50/80 text-[11px] font-bold uppercase tracking-wider text-neutral-500">
                  <th className="py-3.5 px-5">Image</th>
                  <th className="py-3.5 px-5">Links To</th>
                  <th className="py-3.5 px-4 text-center">Status</th>
                  <th className="py-3.5 px-4 text-center">Sort</th>
                  <th className="py-3.5 px-4 text-center">Created</th>
                  <th className="py-3.5 px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100 text-sm">
                {billboards.map((billboard) => (
                  <tr key={billboard.id} className="hover:bg-neutral-50/60 transition-colors group">
                    <td className="py-3 px-5">
                      <Image
                        src={billboard.imageURL}
                        alt="Billboard"
                        className="rounded-xl border border-neutral-200 object-cover"
                        width={90}
                        height={50}
                      />
                    </td>
                    <td className="py-3 px-5">
                      {billboard.categoryId
                        ? (
                          <span className="font-bold text-neutral-900 capitalize">
                            {categoryName.get(billboard.categoryId) ?? (
                              <span className="text-neutral-400 font-normal">Unknown category</span>
                            )}
                          </span>
                        )
                        : <span className="text-neutral-400 text-xs">No category</span>
                      }
                    </td>
                    <td className="py-3 px-4 text-center">
                      <AdminBadge variant={billboard.active !== false ? "success" : "neutral"}>
                        {billboard.active !== false ? "Active" : "Hidden"}
                      </AdminBadge>
                    </td>
                    <td className="py-3 px-4 text-center font-semibold text-neutral-600 tabular-nums">
                      {billboard.sortOrder ?? 0}
                    </td>
                    <td className="py-3 px-4 text-center text-xs font-medium text-neutral-500 whitespace-nowrap">
                      {(billboard as { createdAt?: string }).createdAt
                        ? formatDate((billboard as { createdAt?: string }).createdAt as string)
                        : "—"}
                    </td>
                    <td className="py-3 px-5 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <Link
                          href={`/admin/billboards/edit/${billboard.id}`}
                          aria-label="Edit billboard"
                          className="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-900 hover:bg-neutral-100 transition-colors"
                        >
                          <Pencil size={15} />
                        </Link>
                        <button
                          onClick={() => deleteBillboard(billboard.id)}
                          aria-label="Delete billboard"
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

export default TableBillboards;
