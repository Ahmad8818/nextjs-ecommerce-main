"use client";
import TitleHeader from "@/app/(admin)/_components/title-header";
import axios from "axios";
import { useEffect, useMemo, useState } from "react";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import Paper from "@mui/material/Paper";
import { useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import Spinner from "@/components/Spinner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import EditIcon from "@mui/icons-material/Edit";
import CheckIcon from "@mui/icons-material/Check";
import CloseIcon from "@mui/icons-material/Close";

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
  { key: "all", label: "All variants" },
  { key: "low", label: "Low stock" },
  { key: "out", label: "Out of stock" },
];

const statusChip: Record<StockStatus, string> = {
  ok: "bg-emerald-100 text-emerald-800",
  low: "bg-amber-100 text-amber-800",
  out: "bg-red-100 text-red-700",
};
const statusLabel: Record<StockStatus, string> = {
  ok: "In stock",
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
      patch: {
        stockQuantity,
        lowStockThreshold,
        active: editState.active,
      },
    });
  };

  if (isLoading) return <Spinner />;

  if (isError) {
    return (
      <div className="flex flex-col items-center gap-3 py-10">
        <p>Something went wrong loading inventory.</p>
        <Button onClick={() => refetch()} variant="outline">
          Retry
        </Button>
      </div>
    );
  }

  return (
    <>
      <TitleHeader
        title="Inventory"
        description="Set per-variant stock and low-stock thresholds. Stock is server-authoritative; reserved units are held by pending checkouts."
        count={rows.length}
      />

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="flex rounded-md border p-0.5">
          {FILTERS.map((f) => (
            <button
              key={f.key}
              onClick={() => {
                setFilter(f.key);
                cancelEdit();
              }}
              className={`rounded px-3 py-1.5 text-sm font-medium transition ${
                filter === f.key
                  ? "bg-slate-800 text-white"
                  : "text-neutral-600 hover:bg-neutral-100"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search product, SKU or colour…"
          className="max-w-xs"
        />
      </div>

      {capped && (
        <div className="mb-4 rounded-md border border-amber-200 bg-amber-50 px-4 py-2 text-sm text-amber-800">
          Showing the lowest-stock variants only. Refine with search to narrow down further.
        </div>
      )}

      {rows.length === 0 ? (
        <div className="rounded-md border border-dashed py-16 text-center text-gray-500">
          {filter === "all"
            ? "No variants yet. Add product variants to track inventory."
            : filter === "low"
            ? "No low-stock variants. 🎉"
            : "Nothing is out of stock. 🎉"}
        </div>
      ) : (
        <TableContainer component={Paper}>
          <Table sx={{ minWidth: 820 }} aria-label="inventory table">
            <TableHead>
              <TableRow>
                <TableCell>
                  <p className="text-gray-700">Variant</p>
                </TableCell>
                <TableCell align="center">
                  <p className="text-gray-700">Stock</p>
                </TableCell>
                <TableCell align="center">
                  <p className="text-gray-700">Reserved</p>
                </TableCell>
                <TableCell align="center">
                  <p className="text-gray-700">Available</p>
                </TableCell>
                <TableCell align="center">
                  <p className="text-gray-700">Low at</p>
                </TableCell>
                <TableCell align="center">
                  <p className="text-gray-700">Active</p>
                </TableCell>
                <TableCell align="center">
                  <p className="text-gray-700">Status</p>
                </TableCell>
                <TableCell align="right">
                  <p className="text-gray-700">Actions</p>
                </TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {rows.map((row) => {
                const isEditing = editingId === row.id;
                return (
                  <TableRow
                    key={row.id}
                    sx={{ "&:last-child td, &:last-child th": { border: 0 } }}
                  >
                    <TableCell component="th" scope="row">
                      <div className="min-w-0">
                        <p className="truncate font-medium">{row.productTitle}</p>
                        <p className="truncate text-xs text-gray-500">
                          {[row.sizeName, row.color].filter(Boolean).join(" · ") || "—"}
                          <span className="ml-2 text-neutral-400">SKU: {row.sku}</span>
                        </p>
                      </div>
                    </TableCell>
                    <TableCell align="center">
                      {isEditing && editState ? (
                        <Input
                          type="number"
                          min={0}
                          value={editState.stockQuantity}
                          onChange={(e) =>
                            setEditState({ ...editState, stockQuantity: e.target.value })
                          }
                          className="mx-auto w-20 text-center"
                        />
                      ) : (
                        row.stockQuantity
                      )}
                    </TableCell>
                    <TableCell align="center">{row.reservedQuantity}</TableCell>
                    <TableCell align="center">
                      <span
                        className={
                          row.available <= 0
                            ? "font-semibold text-red-600"
                            : row.available <= row.lowStockThreshold
                            ? "font-semibold text-amber-700"
                            : ""
                        }
                      >
                        {row.available}
                      </span>
                    </TableCell>
                    <TableCell align="center">
                      {isEditing && editState ? (
                        <Input
                          type="number"
                          min={0}
                          value={editState.lowStockThreshold}
                          onChange={(e) =>
                            setEditState({
                              ...editState,
                              lowStockThreshold: e.target.value,
                            })
                          }
                          className="mx-auto w-20 text-center"
                        />
                      ) : (
                        row.lowStockThreshold
                      )}
                    </TableCell>
                    <TableCell align="center">
                      {isEditing && editState ? (
                        <input
                          type="checkbox"
                          checked={editState.active}
                          onChange={(e) =>
                            setEditState({ ...editState, active: e.target.checked })
                          }
                          className="h-4 w-4 cursor-pointer"
                        />
                      ) : (
                        <span
                          className={`rounded px-2 py-0.5 text-xs font-medium ${
                            row.active
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-neutral-200 text-neutral-600"
                          }`}
                        >
                          {row.active ? "Yes" : "No"}
                        </span>
                      )}
                    </TableCell>
                    <TableCell align="center">
                      <span
                        className={`rounded px-2 py-0.5 text-xs font-medium ${statusChip[row.status]}`}
                      >
                        {statusLabel[row.status]}
                      </span>
                    </TableCell>
                    <TableCell align="right">
                      {isEditing ? (
                        <div className="flex items-center justify-end gap-2">
                          <button
                            title="Save"
                            disabled={saveMutation.isPending}
                            onClick={() => saveEdit(row)}
                          >
                            <CheckIcon className="text-green-600" />
                          </button>
                          <button title="Cancel" onClick={cancelEdit}>
                            <CloseIcon className="text-gray-500" />
                          </button>
                        </div>
                      ) : (
                        <button title="Edit stock" onClick={() => startEdit(row)}>
                          <EditIcon className="text-neutral-700" />
                        </button>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </TableContainer>
      )}

      {hasNextPage && (
        <div className="mt-4 flex justify-center">
          <Button
            variant="outline"
            onClick={() => fetchNextPage()}
            disabled={isFetchingNextPage}
          >
            {isFetchingNextPage ? "Loading…" : "Load more"}
          </Button>
        </div>
      )}
    </>
  );
};

export default InventoryManager;
