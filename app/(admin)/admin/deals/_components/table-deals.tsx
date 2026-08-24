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
import { formatCurrency } from "@/lib/currency";
import type { DealType, DealTargetType } from "@/types";

interface AdminDeal {
  id: string;
  title: string;
  type: DealType;
  value: number;
  targetType: DealTargetType;
  productIds: string[];
  categoryIds: string[];
  buyX?: number | null;
  getY?: number | null;
  startAt: string;
  endAt: string;
  active: boolean;
  usageLimit?: number | null;
  usageCount?: number | null;
}

function dealStatus(deal: AdminDeal): { label: string; className: string } {
  const now = Date.now();
  const start = new Date(deal.startAt).getTime();
  const end = new Date(deal.endAt).getTime();
  if (!deal.active) return { label: "Disabled", className: "bg-neutral-200 text-neutral-600" };
  if (now < start) return { label: "Scheduled", className: "bg-blue-100 text-blue-700" };
  if (now >= end) return { label: "Expired", className: "bg-neutral-200 text-neutral-500" };
  if (deal.usageLimit != null && (deal.usageCount ?? 0) >= deal.usageLimit)
    return { label: "Used up", className: "bg-amber-100 text-amber-700" };
  return { label: "Live", className: "bg-green-100 text-green-700" };
}

function dealValue(deal: AdminDeal): string {
  if (deal.type === "PERCENTAGE") return `${deal.value}% off`;
  if (deal.type === "FIXED") return `${formatCurrency(deal.value)} off`;
  return `Buy ${deal.buyX ?? "?"} get ${deal.getY ?? "?"}`;
}

function dealTarget(deal: AdminDeal): string {
  if (deal.targetType === "STORE") return "Whole store";
  if (deal.targetType === "PRODUCT") return `${deal.productIds.length} product(s)`;
  return `${deal.categoryIds.length} category(ies)`;
}

const TableDeals = () => {
  const queryClient = useQueryClient();

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["admin-deals"],
    queryFn: async () => {
      const { data } = await axios.get("/api/deals?all=true");
      return (data ?? []) as AdminDeal[];
    },
  });

  const deleteDeal = async (id: string) => {
    if (!window.confirm("Delete this deal? This cannot be undone.")) return;
    try {
      await axios.delete(`/api/deals/${id}`);
      queryClient.invalidateQueries({ queryKey: ["admin-deals"] });
      toast.success("Deal deleted");
    } catch (error) {
      toast.error("Something went wrong");
    }
  };

  if (isLoading) return <Spinner />;

  if (isError) {
    return (
      <div className="flex flex-col items-center gap-3 py-10">
        <p>Something went wrong loading deals.</p>
        <button
          onClick={() => refetch()}
          className="rounded-md bg-neutral-800 px-4 py-2 text-white"
        >
          Retry
        </button>
      </div>
    );
  }

  const deals = data ?? [];

  return (
    <>
      <TitleHeader
        title="Deals"
        count={deals.length}
        description="Discounts applied server-side. Percentage / fixed reduce price; buy-x-get-y shows a badge."
        url="/admin/deals/new"
      />
      {deals.length === 0 ? (
        <p className="py-10 text-center text-neutral-500">
          No deals yet. Create one to start a promotion.
        </p>
      ) : (
        <TableContainer component={Paper}>
          <Table sx={{ minWidth: 720 }} aria-label="deals table">
            <TableHead>
              <TableRow>
                <TableCell>
                  <p className="text-gray-700">Title</p>
                </TableCell>
                <TableCell align="center">
                  <p className="text-gray-700">Discount</p>
                </TableCell>
                <TableCell align="center">
                  <p className="text-gray-700">Applies To</p>
                </TableCell>
                <TableCell align="center">
                  <p className="text-gray-700">Window</p>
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
              {deals.map((deal) => {
                const status = dealStatus(deal);
                return (
                  <TableRow
                    key={deal.id}
                    sx={{ "&:last-child td, &:last-child th": { border: 0 } }}
                  >
                    <TableCell component="th" scope="row">
                      {deal.title}
                    </TableCell>
                    <TableCell align="center">{dealValue(deal)}</TableCell>
                    <TableCell align="center">{dealTarget(deal)}</TableCell>
                    <TableCell align="center">
                      <span className="text-xs text-neutral-600">
                        {formatDate(deal.startAt)} → {formatDate(deal.endAt)}
                      </span>
                    </TableCell>
                    <TableCell align="center">
                      <span
                        className={`rounded-full px-2 py-0.5 text-xs font-medium ${status.className}`}
                      >
                        {status.label}
                      </span>
                    </TableCell>
                    <TableCell align="center">
                      <button
                        onClick={() => deleteDeal(deal.id)}
                        aria-label="Delete deal"
                      >
                        <DeleteIcon className="text-red-600" />
                      </button>
                      <Link
                        href={`/admin/deals/edit/${deal.id}`}
                        aria-label="Edit deal"
                      >
                        <EditIcon />
                      </Link>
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

export default TableDeals;
