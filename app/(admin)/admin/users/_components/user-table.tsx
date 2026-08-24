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
import formatDate from "@/app/utils/formateDate";
import Spinner from "@/components/Spinner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/hooks/use-auth";

type Role = "USER" | "ADMIN";

interface AdminUser {
  id: string;
  email: string;
  name: string | null;
  image: string | null;
  phone: string | null;
  authProvider: "LOCAL" | "GOOGLE";
  emailVerified: boolean;
  role: Role;
  createdAt: string;
  updatedAt: string;
  _count: { orders: number; addresses: number };
}

interface UsersPage {
  items: AdminUser[];
  nextCursor: string | null;
  hasMore: boolean;
}

const selectClass =
  "flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm";

const UserTable = () => {
  const queryClient = useQueryClient();
  const { user: me } = useAuth();

  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  const [roleFilter, setRoleFilter] = useState<"" | Role>("");

  // Debounce the search box so we don't refetch on every keystroke.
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
    queryKey: ["admin-users", debounced, roleFilter],
    initialPageParam: undefined as string | undefined,
    queryFn: async ({ pageParam }) => {
      const params = new URLSearchParams();
      if (pageParam) params.set("cursor", pageParam);
      if (debounced) params.set("q", debounced);
      if (roleFilter) params.set("role", roleFilter);
      const { data } = await axios.get(`/api/admin/users?${params.toString()}`);
      return data as UsersPage;
    },
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });

  const users = useMemo(
    () => data?.pages.flatMap((p) => p.items) ?? [],
    [data]
  );
  const total = users.length;

  const roleMutation = useMutation({
    mutationFn: async ({ id, role }: { id: string; role: Role }) => {
      const { data } = await axios.patch(`/api/admin/users/${id}`, { role });
      return data as AdminUser;
    },
    onSuccess: (updated) => {
      toast.success(
        updated.role === "ADMIN" ? "User promoted to admin" : "Admin role removed"
      );
      queryClient.invalidateQueries({ queryKey: ["admin-users"] });
    },
    onError: (err) => {
      const msg =
        axios.isAxiosError(err) && err.response?.data?.error
          ? err.response.data.error
          : "Something went wrong";
      toast.error(msg);
    },
  });

  const changeRole = (u: AdminUser) => {
    const next: Role = u.role === "ADMIN" ? "USER" : "ADMIN";
    const label = u.name || u.email;
    const question =
      next === "ADMIN"
        ? `Grant admin access to ${label}? Admins can manage the entire store.`
        : `Remove admin access from ${label}?`;
    if (!window.confirm(question)) return;
    roleMutation.mutate({ id: u.id, role: next });
  };

  if (isLoading) return <Spinner />;

  if (isError) {
    return (
      <div className="flex flex-col items-center gap-3 py-10">
        <p>Something went wrong loading users.</p>
        <Button onClick={() => refetch()} variant="outline">
          Retry
        </Button>
      </div>
    );
  }

  return (
    <>
      <TitleHeader
        title="Users & Roles"
        description="Manage customer accounts and admin access. Roles are enforced server-side."
        count={total}
      />

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search name or email…"
          className="max-w-xs"
        />
        <select
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value as "" | Role)}
          className={`${selectClass} max-w-[160px]`}
        >
          <option value="">All roles</option>
          <option value="ADMIN">Admins</option>
          <option value="USER">Customers</option>
        </select>
      </div>

      {users.length === 0 ? (
        <div className="rounded-md border border-dashed py-16 text-center text-gray-500">
          No users match your filters.
        </div>
      ) : (
        <TableContainer component={Paper}>
          <Table sx={{ minWidth: 720 }} aria-label="users table">
            <TableHead>
              <TableRow>
                <TableCell width={5}>
                  <p className="text-gray-700">User</p>
                </TableCell>
                <TableCell align="center">
                  <p className="text-gray-700">Provider</p>
                </TableCell>
                <TableCell align="center">
                  <p className="text-gray-700">Role</p>
                </TableCell>
                <TableCell align="center">
                  <p className="text-gray-700">Orders</p>
                </TableCell>
                <TableCell align="center">
                  <p className="text-gray-700">Joined</p>
                </TableCell>
                <TableCell align="right">
                  <p className="text-gray-700">Actions</p>
                </TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {users.map((u) => {
                const isSelf = me?.id === u.id;
                return (
                  <TableRow
                    key={u.id}
                    sx={{ "&:last-child td, &:last-child th": { border: 0 } }}
                  >
                    <TableCell component="th" scope="row">
                      <div className="flex items-center gap-3">
                        {u.image ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={u.image}
                            alt={u.name || u.email}
                            className="h-10 w-10 rounded-full border object-cover"
                          />
                        ) : (
                          <div className="flex h-10 w-10 items-center justify-center rounded-full border bg-neutral-100 text-sm font-semibold uppercase text-neutral-600">
                            {(u.name || u.email).charAt(0)}
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="truncate font-medium">
                            {u.name || "—"}
                            {isSelf && (
                              <span className="ml-2 rounded bg-sky-100 px-1.5 py-0.5 text-xs text-sky-700">
                                You
                              </span>
                            )}
                          </p>
                          <p className="truncate text-xs text-gray-500">
                            {u.email}
                          </p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell align="center">
                      <span className="rounded bg-neutral-100 px-2 py-0.5 text-xs text-neutral-700">
                        {u.authProvider === "GOOGLE" ? "Google" : "Local"}
                      </span>
                    </TableCell>
                    <TableCell align="center">
                      <span
                        className={`rounded px-2 py-0.5 text-xs font-medium ${
                          u.role === "ADMIN"
                            ? "bg-amber-100 text-amber-800"
                            : "bg-neutral-100 text-neutral-700"
                        }`}
                      >
                        {u.role === "ADMIN" ? "Admin" : "Customer"}
                      </span>
                    </TableCell>
                    <TableCell align="center">{u._count.orders}</TableCell>
                    <TableCell align="center">
                      <p className="whitespace-nowrap text-sm">
                        {formatDate(u.createdAt)}
                      </p>
                    </TableCell>
                    <TableCell align="right">
                      <Button
                        size="sm"
                        variant={u.role === "ADMIN" ? "outline" : "default"}
                        disabled={
                          (isSelf && u.role === "ADMIN") ||
                          roleMutation.isPending
                        }
                        title={
                          isSelf && u.role === "ADMIN"
                            ? "You cannot remove your own admin role"
                            : undefined
                        }
                        onClick={() => changeRole(u)}
                      >
                        {u.role === "ADMIN" ? "Remove admin" : "Make admin"}
                      </Button>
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

export default UserTable;
