"use client";
import TitleHeader from "@/app/(admin)/_components/title-header";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import Paper from "@mui/material/Paper";
import axios from "axios";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Spinner from "@/components/Spinner";
import formatDate, { sortByDate } from "@/app/utils/formateDate";
import { useState } from "react";
import DeleteIcon from "@mui/icons-material/Delete";
import EditIcon from "@mui/icons-material/Edit";
import CheckIcon from "@mui/icons-material/Check";
import CloseIcon from "@mui/icons-material/Close";
import toast from "react-hot-toast";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

type Size = {
  id: string;
  name: string;
  createdAt: string;
};

const TableSizes = () => {
  const queryClient = useQueryClient();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editValue, setEditValue] = useState("");

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["sizes"],
    queryFn: async () => {
      const { data } = await axios.get("/api/sizes");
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

  if (isLoading)
    return (
      <div className="flex justify-center py-20">
        <Spinner />
      </div>
    );
  if (isError)
    return (
      <div className="flex flex-col items-center gap-3 py-20">
        <p className="text-gray-600">Something went wrong loading sizes.</p>
        <Button variant="outline" onClick={() => refetch()}>
          Retry
        </Button>
      </div>
    );

  return (
    <>
      <TitleHeader
        title="Sizes"
        count={data?.length}
        description="Manage sizes for your store. A size in use by a product or variant can't be deleted."
        url="/admin/sizes/new"
      />
      {data && data.length === 0 ? (
        <div className="rounded-md border border-dashed py-16 text-center text-gray-500">
          No sizes yet. Add your first size.
        </div>
      ) : (
        <TableContainer component={Paper}>
          <Table sx={{ minWidth: 650 }} aria-label="sizes table">
            <TableHead>
              <TableRow>
                <TableCell>
                  <p className="text-gray-700">Value</p>
                </TableCell>
                <TableCell align="center">
                  <p className="text-gray-700">Date</p>
                </TableCell>
                <TableCell align="right">
                  <p className="text-gray-700">Actions</p>
                </TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {data?.map((size) => {
                const isEditing = editingId === size.id;
                return (
                  <TableRow
                    key={size.id}
                    sx={{ "&:last-child td, &:last-child th": { border: 0 } }}
                  >
                    <TableCell component="th" scope="row" align="left">
                      {isEditing ? (
                        <Input
                          value={editValue}
                          autoFocus
                          onChange={(e) => setEditValue(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") saveEdit(size.id);
                            if (e.key === "Escape") setEditingId(null);
                          }}
                          className="max-w-[200px]"
                        />
                      ) : (
                        size.name
                      )}
                    </TableCell>
                    <TableCell align="center">
                      {formatDate(size.createdAt)}
                    </TableCell>
                    <TableCell align="right">
                      {isEditing ? (
                        <div className="flex items-center justify-end gap-2">
                          <button
                            title="Save"
                            disabled={renameMutation.isPending}
                            onClick={() => saveEdit(size.id)}
                          >
                            <CheckIcon className="text-green-600" />
                          </button>
                          <button title="Cancel" onClick={() => setEditingId(null)}>
                            <CloseIcon className="text-gray-500" />
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center justify-end gap-2">
                          <button title="Rename" onClick={() => startEdit(size)}>
                            <EditIcon className="text-neutral-700" />
                          </button>
                          <button
                            title="Delete"
                            disabled={deleteMutation.isPending}
                            onClick={() => remove(size)}
                          >
                            <DeleteIcon className="text-red-600" />
                          </button>
                        </div>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </TableContainer>
      )}
    </>
  );
};

export default TableSizes;
