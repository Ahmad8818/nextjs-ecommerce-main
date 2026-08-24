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
import type { StoreBillboard, StoreCategory } from "@/types";

const ActiveChip = ({ active }: { active?: boolean | null }) => (
  <span
    className={`rounded-full px-2 py-0.5 text-xs font-medium ${
      active !== false
        ? "bg-green-100 text-green-700"
        : "bg-neutral-200 text-neutral-600"
    }`}
  >
    {active !== false ? "Active" : "Hidden"}
  </span>
);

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
    } catch (error) {
      toast.error("Something went wrong");
    }
  };

  if (isLoading) return <Spinner />;

  if (isError) {
    return (
      <div className="flex flex-col items-center gap-3 py-10">
        <p>Something went wrong loading billboards.</p>
        <button
          onClick={() => refetch()}
          className="rounded-md bg-neutral-800 px-4 py-2 text-white"
        >
          Retry
        </button>
      </div>
    );
  }

  const billboards = data?.billboards ?? [];
  const categoryName = new Map(
    (data?.categories ?? []).map((c) => [c.id, c.category])
  );

  return (
    <>
      <TitleHeader
        title="Billboards"
        count={billboards.length}
        description="Hero slides for the home page. Each links to a category."
        url="/admin/billboards/new"
      />
      {billboards.length === 0 ? (
        <p className="py-10 text-center text-neutral-500">
          No billboards yet. Add one to build your home hero slider.
        </p>
      ) : (
        <TableContainer component={Paper}>
          <Table sx={{ minWidth: 650 }} aria-label="billboards table">
            <TableHead>
              <TableRow>
                <TableCell width="120px">
                  <p className="text-gray-700">Image</p>
                </TableCell>
                <TableCell align="left">
                  <p className="text-gray-700">Links to</p>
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
              {billboards.map((billboard) => (
                <TableRow
                  key={billboard.id}
                  sx={{ "&:last-child td, &:last-child th": { border: 0 } }}
                >
                  <TableCell component="th" scope="row">
                    <Image
                      src={billboard.imageURL}
                      alt="Billboard"
                      className="rounded-sm border object-cover"
                      width={90}
                      height={50}
                    />
                  </TableCell>
                  <TableCell align="left">
                    {billboard.categoryId
                      ? categoryName.get(billboard.categoryId) ?? (
                          <span className="text-neutral-400">Unknown category</span>
                        )
                      : <span className="text-neutral-400">No category</span>}
                  </TableCell>
                  <TableCell align="center">
                    <ActiveChip active={billboard.active} />
                  </TableCell>
                  <TableCell align="center">{billboard.sortOrder ?? 0}</TableCell>
                  <TableCell align="center">
                    {(billboard as { createdAt?: string }).createdAt
                      ? formatDate((billboard as { createdAt?: string }).createdAt as string)
                      : "—"}
                  </TableCell>
                  <TableCell align="center">
                    <button
                      onClick={() => deleteBillboard(billboard.id)}
                      aria-label="Delete billboard"
                    >
                      <DeleteIcon className="text-red-600" />
                    </button>
                    <Link
                      href={`/admin/billboards/edit/${billboard.id}`}
                      aria-label="Edit billboard"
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

export default TableBillboards;
