"use client";
import AdminHeader from "@/components/admin/ui/admin-header";
import AdminBadge from "@/components/admin/ui/admin-badge";
import axios from "axios";
import { useEffect, useMemo, useState } from "react";
import { useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import formatDate from "@/app/utils/formateDate";
import { Loader2, ShieldAlert, RefreshCw, Search, Users, Shield, ShieldOff } from "lucide-react";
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

  return (
    <div className="space-y-6">
      <AdminHeader
        title="Users & Roles"
        description="Manage customer accounts and admin access. Roles are enforced server-side."
        count={isLoading ? undefined : users.length}
      />

      {/* Toolbar */}
      <div className="rounded-2xl border border-neutral-200/80 bg-white p-4 shadow-card">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[240px]">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name or email…"
              className="pl-10"
            />
          </div>
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value as "" | Role)}
            className="h-10 rounded-xl border border-neutral-200/80 bg-neutral-50 px-3 text-xs font-semibold text-neutral-700 outline-none focus:border-neutral-900 focus:bg-white transition-colors"
          >
            <option value="">All Roles</option>
            <option value="ADMIN">Admins</option>
            <option value="USER">Customers</option>
          </select>
        </div>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-20 bg-white rounded-2xl border border-neutral-200/80 shadow-subtle">
          <Loader2 className="h-7 w-7 animate-spin text-neutral-900" />
        </div>
      ) : isError ? (
        <div className="flex flex-col items-center gap-3 py-16 rounded-2xl border border-red-200 bg-red-50/50 text-center shadow-subtle p-6">
          <ShieldAlert size={36} className="text-red-500" />
          <p className="text-sm font-semibold text-red-900">Something went wrong loading users.</p>
          <Button size="sm" variant="outline" onClick={() => refetch()} className="rounded-full gap-2">
            <RefreshCw size={14} /> Retry
          </Button>
        </div>
      ) : users.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 px-4 rounded-2xl border border-neutral-200/80 bg-white text-center shadow-card space-y-2">
          <Users size={36} className="text-neutral-300" />
          <p className="text-base font-bold text-neutral-900">No users found</p>
          <p className="text-sm text-neutral-500">Try adjusting your search or role filters.</p>
        </div>
      ) : (
        <div className="rounded-2xl border border-neutral-200/80 bg-white shadow-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-neutral-200/80 bg-neutral-50/80 text-[11px] font-bold uppercase tracking-wider text-neutral-500">
                  <th className="py-3.5 px-5 sm:px-6">User</th>
                  <th className="py-3.5 px-4 text-center">Provider</th>
                  <th className="py-3.5 px-4 text-center">Role</th>
                  <th className="py-3.5 px-4 text-center">Orders</th>
                  <th className="py-3.5 px-4 text-center">Joined</th>
                  <th className="py-3.5 px-5 sm:px-6 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100 text-sm">
                {users.map((u) => {
                  const isSelf = me?.id === u.id;
                  return (
                    <tr key={u.id} className="hover:bg-neutral-50/60 transition-colors">
                      <td className="py-4 px-5 sm:px-6">
                        <div className="flex items-center gap-3">
                          {u.image ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={u.image}
                              alt={u.name || u.email}
                              className="h-9 w-9 rounded-full border border-neutral-200 object-cover flex-shrink-0"
                            />
                          ) : (
                            <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full border border-neutral-200 bg-neutral-100 text-sm font-bold uppercase text-neutral-600">
                              {(u.name || u.email).charAt(0)}
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="font-bold text-neutral-900 truncate max-w-[180px]">
                              {u.name || "—"}
                              {isSelf && (
                                <span className="ml-2 rounded-full bg-sky-100 px-1.5 py-0.5 text-[10px] font-bold text-sky-700">
                                  You
                                </span>
                              )}
                            </p>
                            <p className="truncate text-xs font-medium text-neutral-500 max-w-[200px]">
                              {u.email}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="py-4 px-4 text-center">
                        <span className="rounded-full bg-neutral-100 px-2.5 py-0.5 text-xs font-semibold text-neutral-700">
                          {u.authProvider === "GOOGLE" ? "Google" : "Local"}
                        </span>
                      </td>
                      <td className="py-4 px-4 text-center">
                        <AdminBadge variant={u.role === "ADMIN" ? "warning" : "neutral"}>
                          {u.role === "ADMIN" ? "Admin" : "Customer"}
                        </AdminBadge>
                      </td>
                      <td className="py-4 px-4 text-center font-bold text-neutral-700 tabular-nums">
                        {u._count.orders}
                      </td>
                      <td className="py-4 px-4 text-center text-xs font-medium text-neutral-500 whitespace-nowrap">
                        {formatDate(u.createdAt)}
                      </td>
                      <td className="py-4 px-5 sm:px-6 text-right">
                        <Button
                          size="sm"
                          variant={u.role === "ADMIN" ? "outline" : "default"}
                          disabled={(isSelf && u.role === "ADMIN") || roleMutation.isPending}
                          title={isSelf && u.role === "ADMIN" ? "You cannot remove your own admin role" : undefined}
                          onClick={() => changeRole(u)}
                          className="rounded-xl gap-1.5 text-xs font-bold"
                        >
                          {u.role === "ADMIN" ? (
                            <><ShieldOff size={13} /> Remove Admin</>
                          ) : (
                            <><Shield size={13} /> Make Admin</>
                          )}
                        </Button>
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
            {isFetchingNextPage ? <Loader2 className="h-4 w-4 animate-spin" /> : <span>Load More Users</span>}
          </Button>
        </div>
      )}
    </div>
  );
};

export default UserTable;
