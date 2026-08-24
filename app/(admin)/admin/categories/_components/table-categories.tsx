"use client";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import Paper from "@mui/material/Paper";
import DeleteIcon from "@mui/icons-material/Delete";
import EditIcon from "@mui/icons-material/Edit";
import Link from "next/link";
import axios from "axios";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import Spinner from "@/components/Spinner";
import TitleHeader from "@/app/(admin)/_components/title-header";
import formatDate from "@/app/utils/formateDate";
import toast from "react-hot-toast";
import Image from "next/image";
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

  if (isLoading) return <Spinner />;

  if (isError) {
    return (
      <div className="flex flex-col items-center gap-3 py-10">
        <p>Something went wrong loading categories.</p>
        <button
          onClick={() => refetch()}
          className="rounded-md bg-neutral-800 px-4 py-2 text-white"
        >
          Retry
        </button>
      </div>
    );
  }

  const categories = data ?? [];

  return (
    <>
      <TitleHeader
        title="Categories"
        count={categories.length}
        description="Manage store categories. Categories are independent of billboards."
        url="/admin/categories/new"
      />
      {categories.length === 0 ? (
        <p className="py-10 text-center text-neutral-500">
          No categories yet. Add your first category to get started.
        </p>
      ) : (
        <TableContainer component={Paper}>
          <Table sx={{ minWidth: 650 }} aria-label="categories table">
            <TableHead>
              <TableRow>
                <TableCell width="90px">
                  <p className="text-gray-700">Image</p>
                </TableCell>
                <TableCell>
                  <p className="text-gray-700">Name</p>
                </TableCell>
                <TableCell align="center">
                  <p className="text-gray-700">Status</p>
                </TableCell>
                <TableCell align="center">
                  <p className="text-gray-700">Sort</p>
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
              {categories.map((category) => (
                <TableRow
                  key={category.id}
                  sx={{ "&:last-child td, &:last-child th": { border: 0 } }}
                >
                  <TableCell component="th" scope="row">
                    {category.image ? (
                      <Image
                        src={category.image}
                        alt={category.category}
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
                  <TableCell align="left" className="capitalize">
                    {category.category}
                  </TableCell>
                  <TableCell align="center">
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                        category.active !== false
                          ? "bg-green-100 text-green-700"
                          : "bg-neutral-200 text-neutral-600"
                      }`}
                    >
                      {category.active !== false ? "Active" : "Hidden"}
                    </span>
                  </TableCell>
                  <TableCell align="center">{category.sortOrder ?? 0}</TableCell>
                  <TableCell align="center">
                    {category.createdAt ? formatDate(category.createdAt) : "—"}
                  </TableCell>
                  <TableCell align="center">
                    <button
                      onClick={() => deleteCategory(category.id)}
                      aria-label="Delete category"
                    >
                      <DeleteIcon className="text-red-600" />
                    </button>
                    <Link
                      href={`/admin/categories/edit/${category.id}`}
                      aria-label="Edit category"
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
    </>
  );
};

export default TableCategories;
