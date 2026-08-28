"use client";
import AdminHeader from "@/components/admin/ui/admin-header";
import Link from "next/link";
import axios from "axios";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, ShieldAlert, RefreshCw, Pencil, Trash2, Check, X, Plus, ChevronDown } from "lucide-react";
import formatDate, { sortByDate } from "@/app/utils/formateDate";
import { useState } from "react";
import toast from "react-hot-toast";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

type Size = {
  id: string;
  name: string;
  createdAt: string;
};

type Category = {
  id: string;
  category: string;
};

const TableSizes = () => {
  const queryClient = useQueryClient();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editValue, setEditValue] = useState("");
  const [selectedCategoryId, setSelectedCategoryId] = useState("");

  const { data: categories } = useQuery({
    queryKey: ["categories"],
    queryFn: async () => {
      const { data } = await axios.get("/api/categories");
      return data as Category[];
    },
  });

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["sizes", selectedCategoryId],
    queryFn: async () => {
      const url = selectedCategoryId ? `/api/sizes/${selectedCategoryId}` : "/api/sizes";
      const { data } = await axios.get(url);
      return sortByDate(data) as Size[];
    },
  });

  const renameMutation = useMutation({
    mutationFn: async ({ id, name }: { id: string; name: string }) => {
      await axios.put(`/api/admin/sizes/${id}`, { name });
    },
    onSuccess: () => {
      toast.success("Size updated");
      setEditingId(null);
      queryClient.invalidateQueries({ queryKey: ["sizes"] });
    },
    onError: (err) => {
      const msg =
        axios.isAxiosError(err) && err.response?.data?.error
          ? err.response.data.error
          : "Something went wrong";
      toast.error(msg);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await axios.delete(`/api/admin/sizes/${id}`);
    },
    onSuccess: () => {
      toast.success("Size deleted");
      queryClient.invalidateQueries({ queryKey: ["sizes"] });
    },
    onError: (err) => {
      // Surfaces the 409 "still referenced" guard message from the server.
      const msg =
        axios.isAxiosError(err) && err.response?.data?.error
          ? err.response.data.error
          : "Something went wrong";
      toast.error(msg);
    },
  });

  const startEdit = (size: Size) => {
    setEditingId(size.id);
    setEditValue(size.name);
  };

  const saveEdit = (id: string) => {
    const name = editValue.trim();
    if (!name) return toast.error("Name is required");
    renameMutation.mutate({ id, name });
  };

  const remove = (size: Size) => {
    if (!window.confirm(`Delete size "${size.name}"?`)) return;
    deleteMutation.mutate(size.id);
  };

  return (
    <div className="space-y-6">
      <AdminHeader
        title="Sizes"
        count={isLoading ? undefined : (data?.length ?? 0)}
        description="Manage sizes for your store. A size in use by a product or variant can't be deleted."
        actions={
          <Button asChild className="rounded-full font-bold gap-2">
            <Link href={selectedCategoryId ? `/admin/sizes/new?categoryId=${selectedCategoryId}` : "/admin/sizes/new"}>
              <Plus size={16} />
              New Size
            </Link>
          </Button>
        }
      />

      <div className="flex flex-col sm:flex-row sm:items-center gap-4 bg-white p-5 rounded-2xl border border-neutral-200/80 shadow-subtle max-w-xs">
        <div className="w-full">
          <label htmlFor="category-filter" className="block text-xs font-bold uppercase tracking-wider text-neutral-500 mb-1.5">
            Filter by Category
          </label>
          <div className="relative inline-flex items-center w-full">
            <select
              id="category-filter"
              value={selectedCategoryId}
              onChange={(e) => setSelectedCategoryId(e.target.value)}
              className="appearance-none w-full bg-white border border-neutral-200 rounded-xl px-4 py-2.5 pr-10 text-sm font-semibold text-neutral-800 focus:outline-none focus:ring-2 focus:ring-neutral-950 transition shadow-sm"
            >
              <option value="">All Categories</option>
              {categories?.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.category[0].toUpperCase() + c.category.slice(1)}
                </option>
              ))}
            </select>
            <ChevronDown className="absolute right-3.5 pointer-events-none w-4 h-4 text-neutral-500" />
          </div>
        </div>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-20 bg-white rounded-2xl border border-neutral-200/80 shadow-subtle">
          <Loader2 className="h-7 w-7 animate-spin text-neutral-900" />
        </div>
      ) : isError ? (
        <div className="flex flex-col items-center gap-3 py-16 rounded-2xl border border-red-200 bg-red-50/50 text-center shadow-subtle p-6">
          <ShieldAlert size={36} className="text-red-500" />
          <p className="text-sm font-semibold text-red-900">Something went wrong loading sizes.</p>
          <Button size="sm" variant="outline" onClick={() => refetch()} className="rounded-full gap-2">
            <RefreshCw size={14} /> Retry
          </Button>
        </div>
      ) : data && data.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 px-4 rounded-2xl border border-neutral-200/80 bg-white text-center shadow-card space-y-3">
          <p className="text-base font-bold text-neutral-900">No sizes yet</p>
          <p className="text-sm text-neutral-500">Add your first size to get started.</p>
          <Button asChild className="mt-1 rounded-full font-bold">
            <Link href={selectedCategoryId ? `/admin/sizes/new?categoryId=${selectedCategoryId}` : "/admin/sizes/new"}>Add Size</Link>
          </Button>
        </div>
      ) : (
        <div className="rounded-2xl border border-neutral-200/80 bg-white shadow-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-neutral-200/80 bg-neutral-50/80 text-[11px] font-bold uppercase tracking-wider text-neutral-500">
                  <th className="py-3.5 px-5 sm:px-6">Size Value</th>
                  <th className="py-3.5 px-4 text-center">Created</th>
                  <th className="py-3.5 px-5 sm:px-6 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100 text-sm">
                {data?.map((size) => {
                  const isEditing = editingId === size.id;
                  return (
                    <tr key={size.id} className={`transition-colors ${isEditing ? "bg-blue-50/40" : "hover:bg-neutral-50/60"}`}>
                      <td className="py-4 px-5 sm:px-6">
                        {isEditing ? (
                          <Input
                            value={editValue}
                            autoFocus
                            onChange={(e) => setEditValue(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") saveEdit(size.id);
                              if (e.key === "Escape") setEditingId(null);
                            }}
                            className="max-w-[220px] rounded-xl h-9"
                          />
                        ) : (
                          <span className="font-bold text-neutral-900">{size.name}</span>
                        )}
                      </td>
                      <td className="py-4 px-4 text-center text-xs font-medium text-neutral-500 whitespace-nowrap">
                        {formatDate(size.createdAt)}
                      </td>
                      <td className="py-4 px-5 sm:px-6 text-right">
                        {isEditing ? (
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              title="Save"
                              disabled={renameMutation.isPending}
                              onClick={() => saveEdit(size.id)}
                              className="p-1.5 rounded-lg bg-emerald-100 text-emerald-700 hover:bg-emerald-200 transition-colors disabled:opacity-50"
                            >
                              <Check size={15} />
                            </button>
                            <button
                              title="Cancel"
                              onClick={() => setEditingId(null)}
                              className="p-1.5 rounded-lg bg-neutral-100 text-neutral-600 hover:bg-neutral-200 transition-colors"
                            >
                              <X size={15} />
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              title="Rename"
                              onClick={() => startEdit(size)}
                              className="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-900 hover:bg-neutral-100 transition-colors"
                            >
                              <Pencil size={15} />
                            </button>
                            <button
                              title="Delete"
                              disabled={deleteMutation.isPending}
                              onClick={() => remove(size)}
                              className="p-1.5 rounded-lg text-neutral-400 hover:text-red-600 hover:bg-red-50 transition-colors disabled:opacity-50"
                            >
                              <Trash2 size={15} />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

export default TableSizes;
