"use client";
import AdminHeader from "@/components/admin/ui/admin-header";
import AdminBadge from "@/components/admin/ui/admin-badge";
import axios from "axios";
import { useEffect, useMemo, useState } from "react";
import { useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { Loader2, ShieldAlert, RefreshCw, Search, Pencil, Check, X, Filter, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { normalizeNumericInput } from "@/lib/utils";

type StockStatus = "ok" | "low" | "out";
type Filter = "all" | "low" | "out";

interface InventoryRow {
  id: string;
  productId: string;
  productTitle: string;
  sku: string;
  sizeName: string | null;
  color: string | null;
  stockQuantity: number;
  reservedQuantity: number;
  available: number;
  lowStockThreshold: number;
  active: boolean;
  status: StockStatus;
}

interface InventoryPage {
  items: InventoryRow[];
  nextCursor: string | null;
  hasMore: boolean;
  capped: boolean;
}

interface EditState {
  stockQuantity: string;
  lowStockThreshold: string;
  active: boolean;
}

const FILTERS: { key: Filter; label: string }[] = [
  { key: "all", label: "All Variants" },
  { key: "low", label: "Low Stock" },
  { key: "out", label: "Out of Stock" },
];

const statusVariant: Record<StockStatus, "success" | "warning" | "danger"> = {
  ok: "success",
  low: "warning",
  out: "danger",
};
const statusLabel: Record<StockStatus, string> = {
  ok: "In Stock",
  low: "Low",
  out: "Out",
};

const InventoryManager = () => {
  const queryClient = useQueryClient();

  const [filter, setFilter] = useState<Filter>("all");
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editState, setEditState] = useState<EditState | null>(null);

  useEffect(() => {
    const t = setTimeout(() => setDebounced(search.trim()), 350);
    return () => clearTimeout(t);
  }, [search]);

  const {
    data,
    isLoading,
    isError,
    refetch,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useInfiniteQuery({
    queryKey: ["admin-inventory", filter, debounced],
    initialPageParam: undefined as string | undefined,
    queryFn: async ({ pageParam }) => {
      const params = new URLSearchParams();
      params.set("filter", filter);
      if (pageParam) params.set("cursor", pageParam);
      if (debounced) params.set("q", debounced);
      const { data } = await axios.get(`/api/admin/inventory?${params.toString()}`);
      return data as InventoryPage;
    },
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });

  const rows = useMemo(() => data?.pages.flatMap((p) => p.items) ?? [], [data]);
  const capped = data?.pages.some((p) => p.capped) ?? false;

  const saveMutation = useMutation({
    mutationFn: async ({ id, patch }: { id: string; patch: Record<string, unknown> }) => {
      const { data } = await axios.patch(`/api/admin/inventory/${id}`, patch);
      return data as InventoryRow;
    },
    onSuccess: () => {
      toast.success("Inventory updated");
      setEditingId(null);
      setEditState(null);
      queryClient.invalidateQueries({ queryKey: ["admin-inventory"] });
    },
    onError: (err) => {
      const msg =
        axios.isAxiosError(err) && err.response?.data?.error
          ? err.response.data.error
          : "Something went wrong";
      toast.error(msg);
    },
  });

  const startEdit = (row: InventoryRow) => {
    setEditingId(row.id);
    setEditState({
      stockQuantity: String(row.stockQuantity),
      lowStockThreshold: String(row.lowStockThreshold),
      active: row.active,
    });
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditState(null);
  };

  const saveEdit = (row: InventoryRow) => {
    if (!editState) return;
    const stockQuantity = Number(editState.stockQuantity);
    const lowStockThreshold = Number(editState.lowStockThreshold);
    if (!Number.isFinite(stockQuantity) || stockQuantity < 0) {
      return toast.error("Stock must be 0 or more");
    }
    if (!Number.isFinite(lowStockThreshold) || lowStockThreshold < 0) {
      return toast.error("Threshold must be 0 or more");
    }
    saveMutation.mutate({
      id: row.id,
      patch: { stockQuantity, lowStockThreshold, active: editState.active },
    });
  };

  return (
    <div className="space-y-6">
      <AdminHeader
        title="Inventory"
        description="Set per-variant stock and low-stock thresholds. Reserved units are held by pending checkouts."
        count={rows.length}
      />

      {/* Toolbar */}
      <div className="rounded-2xl border border-neutral-200/80 bg-white p-4 shadow-card space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          {/* Filter tabs */}
          <div className="flex items-center gap-1.5">
            <div className="flex items-center gap-1 text-xs text-neutral-500 font-semibold mr-1">
              <Filter size={13} />
              <span>Show:</span>
            </div>
            {FILTERS.map((f) => (
              <button
                key={f.key}
                onClick={() => { setFilter(f.key); cancelEdit(); }}
                className={`rounded-xl px-3.5 py-1.5 text-xs font-bold transition-all ${
                  filter === f.key
                    ? "bg-neutral-900 text-white shadow-sm"
                    : "text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          {/* Search */}
          <div className="relative flex-1 min-w-[240px]">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search product, SKU or colour…"
              className="pl-10"
            />
          </div>
        </div>

        {capped && (
          <div className="flex items-center gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm text-amber-800">
            <AlertTriangle size={15} className="text-amber-500 flex-shrink-0" />
            <span>Showing lowest-stock variants only. Refine with search to narrow further.</span>
          </div>
        )}
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-20 bg-white rounded-2xl border border-neutral-200/80 shadow-subtle">
          <Loader2 className="h-7 w-7 animate-spin text-neutral-900" />
        </div>
      ) : isError ? (
        <div className="flex flex-col items-center gap-3 py-16 rounded-2xl border border-red-200 bg-red-50/50 text-center shadow-subtle p-6">
          <ShieldAlert size={36} className="text-red-500" />
          <p className="text-sm font-semibold text-red-900">Something went wrong loading inventory.</p>
          <Button size="sm" variant="outline" onClick={() => refetch()} className="rounded-full gap-2">
            <RefreshCw size={14} /> Retry
          </Button>
        </div>
      ) : rows.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 px-4 rounded-2xl border border-neutral-200/80 bg-white text-center shadow-card space-y-2">
          <p className="text-base font-bold text-neutral-900">
            {filter === "all" ? "No inventory variants" : filter === "low" ? "🎉 No low-stock variants" : "🎉 Nothing is out of stock"}
          </p>
          <p className="text-sm text-neutral-500">
            {filter === "all" ? "Add product variants to start tracking inventory." : ""}
          </p>
        </div>
      ) : (
        <div className="rounded-2xl border border-neutral-200/80 bg-white shadow-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-neutral-200/80 bg-neutral-50/80 text-[11px] font-bold uppercase tracking-wider text-neutral-500">
                  <th className="py-3.5 px-4 sm:px-6">Variant</th>
                  <th className="py-3.5 px-4 text-center">Stock</th>
                  <th className="py-3.5 px-4 text-center">Reserved</th>
                  <th className="py-3.5 px-4 text-center">Available</th>
                  <th className="py-3.5 px-4 text-center">Low At</th>
                  <th className="py-3.5 px-4 text-center">Active</th>
                  <th className="py-3.5 px-4 text-center">Status</th>
                  <th className="py-3.5 px-4 sm:px-6 text-right">Edit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100 text-sm">
                {rows.map((row) => {
                  const isEditing = editingId === row.id;
                  return (
                    <tr key={row.id} className={`transition-colors ${isEditing ? "bg-blue-50/40" : "hover:bg-neutral-50/60"}`}>
                      <td className="py-4 px-4 sm:px-6">
                        <p className="font-bold text-neutral-900 truncate max-w-[200px]">{row.productTitle}</p>
                        <p className="text-xs font-medium text-neutral-500 mt-0.5">
                          {[row.sizeName, row.color].filter(Boolean).join(" · ") || "—"}
                          <span className="ml-2 font-mono text-neutral-400">SKU: {row.sku}</span>
                        </p>
                      </td>
                      <td className="py-4 px-4 text-center">
                        {isEditing && editState ? (
                          <Input
                            type="number"
                            min={0}
                            value={editState.stockQuantity}
                            onChange={(e) => setEditState({ ...editState, stockQuantity: normalizeNumericInput(e.target.value) })}
                            className="mx-auto w-20 text-center h-8 text-sm rounded-xl"
                          />
                        ) : (
                          <span className="font-bold text-neutral-900 tabular-nums">{row.stockQuantity}</span>
                        )}
                      </td>
                      <td className="py-4 px-4 text-center font-semibold text-neutral-500 tabular-nums">
                        {row.reservedQuantity}
                      </td>
                      <td className="py-4 px-4 text-center">
                        <span className={`font-extrabold tabular-nums ${
                          row.available <= 0 ? "text-red-600" :
                          row.available <= row.lowStockThreshold ? "text-amber-600" :
                          "text-neutral-900"
                        }`}>
                          {row.available}
                        </span>
                      </td>
                      <td className="py-4 px-4 text-center">
                        {isEditing && editState ? (
                          <Input
                            type="number"
                            min={0}
                            value={editState.lowStockThreshold}
                            onChange={(e) => setEditState({ ...editState, lowStockThreshold: normalizeNumericInput(e.target.value) })}
                            className="mx-auto w-20 text-center h-8 text-sm rounded-xl"
                          />
                        ) : (
                          <span className="font-semibold text-neutral-600 tabular-nums">{row.lowStockThreshold}</span>
                        )}
                      </td>
                      <td className="py-4 px-4 text-center">
                        {isEditing && editState ? (
                          <input
                            type="checkbox"
                            checked={editState.active}
                            onChange={(e) => setEditState({ ...editState, active: e.target.checked })}
                            className="h-4 w-4 cursor-pointer accent-neutral-900"
                          />
                        ) : (
                          <AdminBadge variant={row.active ? "success" : "neutral"}>
                            {row.active ? "Yes" : "No"}
                          </AdminBadge>
                        )}
                      </td>
                      <td className="py-4 px-4 text-center">
                        <AdminBadge variant={statusVariant[row.status]}>
                          {statusLabel[row.status]}
                        </AdminBadge>
                      </td>
                      <td className="py-4 px-4 sm:px-6 text-right">
                        {isEditing ? (
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              title="Save"
                              disabled={saveMutation.isPending}
                              onClick={() => saveEdit(row)}
                              className="p-1.5 rounded-lg bg-emerald-100 text-emerald-700 hover:bg-emerald-200 transition-colors disabled:opacity-50"
                            >
                              <Check size={15} />
                            </button>
                            <button
                              title="Cancel"
                              onClick={cancelEdit}
                              className="p-1.5 rounded-lg bg-neutral-100 text-neutral-600 hover:bg-neutral-200 transition-colors"
                            >
                              <X size={15} />
                            </button>
                          </div>
                        ) : (
                          <button
                            title="Edit stock"
                            onClick={() => startEdit(row)}
                            className="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-900 hover:bg-neutral-100 transition-colors"
                          >
                            <Pencil size={15} />
                          </button>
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

      {hasNextPage && (
        <div className="flex justify-center pt-2">
          <Button
            size="lg"
            onClick={() => fetchNextPage()}
            disabled={isFetchingNextPage}
            className="rounded-full gap-2 px-8 font-bold shadow-md"
          >
            {isFetchingNextPage ? <Loader2 className="h-4 w-4 animate-spin" /> : <span>Load More</span>}
          </Button>
        </div>
      )}
    </div>
  );
};

export default InventoryManager;
