"use client";
import { useState } from "react";
import axios from "axios";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import Paper from "@mui/material/Paper";
import DeleteIcon from "@mui/icons-material/Delete";
import EditIcon from "@mui/icons-material/Edit";
import toast from "react-hot-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import Spinner from "@/components/Spinner";
import TitleHeader from "@/app/(admin)/_components/title-header";
import { CURRENCY, formatCurrency } from "@/lib/currency";

interface DeliveryRule {
  id: string;
  country: string;
  city: string | null;
  charge: number;
  isDefault: boolean;
  active: boolean;
}

const EMPTY_FORM = {
  country: "",
  city: "",
  charge: "",
  isDefault: false,
  active: true,
};

const DeliveryManager = () => {
  const queryClient = useQueryClient();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState({ ...EMPTY_FORM });
  const [error, setError] = useState<string | null>(null);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["admin-delivery"],
    queryFn: async () => {
      const { data } = await axios.get("/api/admin/delivery");
      return (data ?? []) as DeliveryRule[];
    },
  });

  const resetForm = () => {
    setForm({ ...EMPTY_FORM });
    setEditingId(null);
    setError(null);
  };

  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: ["admin-delivery"] });

  const saveMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        country: form.country.trim(),
        city: form.city.trim() || null,
        charge: Number(form.charge),
        isDefault: form.isDefault,
        active: form.active,
      };
      if (editingId) {
        await axios.patch(`/api/admin/delivery/${editingId}`, payload);
      } else {
        await axios.post("/api/admin/delivery", payload);
      }
    },
    onSuccess: () => {
      toast.success(editingId ? "Delivery rule updated" : "Delivery rule added");
      resetForm();
      invalidate();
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
      await axios.delete(`/api/admin/delivery/${id}`);
    },
    onSuccess: () => {
      toast.success("Delivery rule deleted");
      invalidate();
    },
    onError: () => toast.error("Could not delete rule"),
  });

  const startEdit = (rule: DeliveryRule) => {
    setEditingId(rule.id);
    setError(null);
    setForm({
      country: rule.country,
      city: rule.city ?? "",
      charge: String(rule.charge),
      isDefault: rule.isDefault,
      active: rule.active,
    });
  };

  const onSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    if (!form.country.trim()) return setError("Country is required");
    const charge = Number(form.charge);
    if (!Number.isFinite(charge) || charge < 0)
      return setError("Charge must be zero or a positive number");
    saveMutation.mutate();
  };

  const onDelete = (rule: DeliveryRule) => {
    if (
      !window.confirm(
        `Delete the delivery rule for ${rule.country}${
          rule.city ? ` / ${rule.city}` : ""
        }?`
      )
    )
      return;
    deleteMutation.mutate(rule.id);
  };

  const rules = data ?? [];

  return (
    <>
      <TitleHeader
        title="Delivery Charges"
        count={rules.length}
        description="Shipping fees resolved server-side at checkout: city rule → country rule → default. Only one default may exist."
      />

      {/* Add / edit form */}
      <form
        onSubmit={onSubmit}
        className="mb-6 grid grid-cols-1 gap-4 rounded-md border bg-neutral-50 p-4 md:grid-cols-2"
      >
        <div className="flex flex-col gap-y-1.5">
          <label htmlFor="country" className="text-sm font-semibold">
            Country
          </label>
          <Input
            id="country"
            value={form.country}
            placeholder="Pakistan"
            onChange={(e) => setForm({ ...form, country: e.target.value })}
          />
        </div>
        <div className="flex flex-col gap-y-1.5">
          <label htmlFor="city" className="text-sm font-semibold">
            City <span className="font-normal text-neutral-500">(optional)</span>
          </label>
          <Input
            id="city"
            value={form.city}
            placeholder="Leave blank for a country-wide rule"
            onChange={(e) => setForm({ ...form, city: e.target.value })}
          />
        </div>
        <div className="flex flex-col gap-y-1.5">
          <label htmlFor="charge" className="text-sm font-semibold">
            Charge ({CURRENCY.symbol})
          </label>
          <Input
            id="charge"
            type="number"
            min={0}
            step="1"
            value={form.charge}
            placeholder="250"
            onChange={(e) => setForm({ ...form, charge: e.target.value })}
          />
        </div>
        <div className="flex flex-col justify-end gap-3">
          <label className="flex cursor-pointer items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={form.isDefault}
              onChange={(e) => setForm({ ...form, isDefault: e.target.checked })}
            />
            Global default (fallback when no city/country rule matches)
          </label>
          <label className="flex cursor-pointer items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={form.active}
              onChange={(e) => setForm({ ...form, active: e.target.checked })}
            />
            Active
          </label>
        </div>

        {error && (
          <p className="text-sm text-red-500 md:col-span-2">{error}</p>
        )}

        <div className="flex items-center gap-3 md:col-span-2">
          <Button
            type="submit"
            disabled={saveMutation.isPending}
            className="bg-green-600 px-6"
          >
            {saveMutation.isPending
              ? "Saving…"
              : editingId
              ? "Save Changes"
              : "Add Rule"}
          </Button>
          {editingId && (
            <Button
              type="button"
              variant="outline"
              onClick={resetForm}
              disabled={saveMutation.isPending}
            >
              Cancel
            </Button>
          )}
        </div>
      </form>

      {isLoading ? (
        <Spinner />
      ) : isError ? (
        <div className="flex flex-col items-center gap-3 py-10">
          <p>Something went wrong loading delivery rules.</p>
          <button
            onClick={() => refetch()}
            className="rounded-md bg-neutral-800 px-4 py-2 text-white"
          >
            Retry
          </button>
        </div>
      ) : rules.length === 0 ? (
        <p className="py-10 text-center text-neutral-500">
          No delivery rules yet. Add one above — start with a global default.
        </p>
      ) : (
        <TableContainer component={Paper}>
          <Table sx={{ minWidth: 640 }} aria-label="delivery charges table">
            <TableHead>
              <TableRow>
                <TableCell>
                  <p className="text-gray-700">Country</p>
                </TableCell>
                <TableCell>
                  <p className="text-gray-700">City</p>
                </TableCell>
                <TableCell align="center">
                  <p className="text-gray-700">Charge</p>
                </TableCell>
                <TableCell align="center">
                  <p className="text-gray-700">Default</p>
                </TableCell>
                <TableCell align="center">
                  <p className="text-gray-700">Status</p>
                </TableCell>
                <TableCell align="center">
                  <p className="text-gray-700">Actions</p>
                </TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {rules.map((rule) => (
                <TableRow
                  key={rule.id}
                  sx={{ "&:last-child td, &:last-child th": { border: 0 } }}
                >
                  <TableCell component="th" scope="row">
                    {rule.country}
                  </TableCell>
                  <TableCell>
                    {rule.city || (
                      <span className="text-neutral-400">All cities</span>
                    )}
                  </TableCell>
                  <TableCell align="center">
                    {formatCurrency(rule.charge)}
                  </TableCell>
                  <TableCell align="center">
                    {rule.isDefault ? (
                      <span className="rounded-full bg-blue-100 px-2 py-0.5 text-xs font-medium text-blue-700">
                        Default
                      </span>
                    ) : (
                      <span className="text-neutral-400">—</span>
                    )}
                  </TableCell>
                  <TableCell align="center">
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                        rule.active
                          ? "bg-green-100 text-green-700"
                          : "bg-neutral-200 text-neutral-500"
                      }`}
                    >
                      {rule.active ? "Active" : "Inactive"}
                    </span>
                  </TableCell>
                  <TableCell align="center">
                    <button
                      onClick={() => startEdit(rule)}
                      aria-label="Edit delivery rule"
                    >
                      <EditIcon />
                    </button>
                    <button
                      onClick={() => onDelete(rule)}
                      disabled={deleteMutation.isPending}
                      aria-label="Delete delivery rule"
                      className="ml-2"
                    >
                      <DeleteIcon className="text-red-600" />
                    </button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}
    </>
  );
};

export default DeliveryManager;
