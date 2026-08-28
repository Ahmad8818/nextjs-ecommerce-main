"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import axios from "axios";
import toast from "react-hot-toast";
import {
  Bell,
  CheckCheck,
  Loader2,
  PackagePlus,
  CreditCard,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  PackageX,
  Ban,
  Undo2,
} from "lucide-react";
import { apiErrorMessage } from "@/lib/api-error";

type NotificationType =
  | "NEW_ORDER"
  | "PAYMENT_PENDING"
  | "PAYMENT_VERIFIED"
  | "PAYMENT_REJECTED"
  | "LOW_STOCK"
  | "OUT_OF_STOCK"
  | "ORDER_CANCELLED"
  | "RETURN_REQUESTED";

interface AdminNotification {
  id: string;
  type: NotificationType;
  title: string;
  message: string;
  link: string | null;
  entityId: string | null;
  read: boolean;
  createdAt: string;
}

interface NotificationListResponse {
  items: AdminNotification[];
  nextCursor: string | null;
  hasMore: boolean;
  unreadCount: number;
}

/** Icon + accent per notification type (kept small; matches admin palette). */
const TYPE_META: Record<NotificationType, { icon: React.ReactNode; accent: string }> = {
  NEW_ORDER: { icon: <PackagePlus size={16} />, accent: "text-blue-600 bg-blue-50" },
  PAYMENT_PENDING: { icon: <CreditCard size={16} />, accent: "text-amber-600 bg-amber-50" },
  PAYMENT_VERIFIED: { icon: <CheckCircle2 size={16} />, accent: "text-emerald-600 bg-emerald-50" },
  PAYMENT_REJECTED: { icon: <XCircle size={16} />, accent: "text-red-600 bg-red-50" },
  LOW_STOCK: { icon: <AlertTriangle size={16} />, accent: "text-amber-600 bg-amber-50" },
  OUT_OF_STOCK: { icon: <PackageX size={16} />, accent: "text-red-600 bg-red-50" },
  ORDER_CANCELLED: { icon: <Ban size={16} />, accent: "text-neutral-600 bg-neutral-100" },
  RETURN_REQUESTED: { icon: <Undo2 size={16} />, accent: "text-purple-600 bg-purple-50" },
};

/** Compact relative time ("just now", "5m", "3h", "2d") — no extra deps. */
function timeAgo(iso: string): string {
  const then = new Date(iso).getTime();
  const secs = Math.max(0, Math.round((Date.now() - then) / 1000));
  if (secs < 45) return "just now";
  const mins = Math.round(secs / 60);
  if (mins < 60) return `${mins}m`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs}h`;
  const days = Math.round(hrs / 24);
  if (days < 7) return `${days}d`;
  return new Date(iso).toLocaleDateString("en-US", { timeZone: "UTC" });
}

/**
 * Admin notification bell (Phase 4). Polls the cheap unread-count endpoint for
 * the badge; only fetches the notification bodies when the dropdown is opened.
 * Clicking a notification marks it read and navigates to its linked entity.
 */
export default function NotificationBell() {
  const router = useRouter();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  // Cheap badge poll (count only) — every 30s, and on window focus.
  const countKey = ["notifications", "unread-count"] as const;
  const { data: countData } = useQuery({
    queryKey: countKey,
    queryFn: async () =>
      (await axios.get<{ count: number }>("/api/notifications/unread-count")).data,
    refetchInterval: 30_000,
  });
  const unreadCount = countData?.count ?? 0;

  // Full list — only fetched while the dropdown is open.
  const listKey = ["notifications", "list"] as const;
  const {
    data: list,
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: listKey,
    queryFn: async () =>
      (await axios.get<NotificationListResponse>("/api/notifications?limit=15&unreadOnly=true")).data,
    enabled: open,
  });

  const refresh = () => {
    qc.invalidateQueries({ queryKey: countKey });
    qc.invalidateQueries({ queryKey: listKey });
  };

  const markRead = useMutation({
    mutationFn: async (body: { id?: string; all?: boolean }) =>
      axios.post("/api/notifications/mark-read", body),
    onMutate: async (body) => {
      await qc.cancelQueries({ queryKey: listKey });
      await qc.cancelQueries({ queryKey: countKey });

      const previousList = qc.getQueryData<NotificationListResponse>(listKey);
      const previousCount = qc.getQueryData<{ count: number }>(countKey);

      qc.setQueryData<NotificationListResponse | undefined>(listKey, (current) => {
        if (!current) return current;
        const items = body.all
          ? []
          : current.items.filter((notification) => notification.id !== body.id);
        return { ...current, items, unreadCount: items.length };
      });
      qc.setQueryData<{ count: number } | undefined>(countKey, (current) =>
        current ? { count: body.all ? 0 : Math.max(0, current.count - 1) } : current
      );

      return { previousList, previousCount };
    },
    onSuccess: () => refresh(),
    onError: (err, _body, context) => {
      if (context?.previousList) qc.setQueryData(listKey, context.previousList);
      if (context?.previousCount) qc.setQueryData(countKey, context.previousCount);
      toast.error(apiErrorMessage(err, "Could not update notifications"));
    },
  });

  const onItemClick = (n: AdminNotification) => {
    if (!n.read) markRead.mutate({ id: n.id });
    setOpen(false);
    if (n.link) router.push(n.link);
  };

  const onMarkAll = () => {
    if (unreadCount === 0) return;
    markRead.mutate(
      { all: true },
      {
        onSuccess: () => toast.success("All notifications marked read"),
      }
    );
  };

  const items = list?.items ?? [];

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="relative flex h-9 w-9 items-center justify-center rounded-full text-neutral-200 hover:bg-neutral-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-neutral-800 focus:ring-neutral-400"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Notifications${unreadCount ? `, ${unreadCount} unread` : ""}`}
      >
        <Bell size={18} />
        {unreadCount > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-[1rem] items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-semibold leading-none text-white">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 mt-2 w-80 max-w-[calc(100vw-2rem)] overflow-hidden rounded-md border bg-white shadow-lg z-50"
        >
          <div className="flex items-center justify-between border-b px-3 py-2">
            <p className="text-sm font-semibold text-neutral-900">Notifications</p>
            <button
              type="button"
              onClick={onMarkAll}
              disabled={unreadCount === 0 || markRead.isPending}
              className="flex items-center gap-1 text-xs font-medium text-neutral-500 hover:text-neutral-900 disabled:opacity-40"
            >
              <CheckCheck size={14} />
              Mark all read
            </button>
          </div>

          <div className="max-h-96 overflow-y-auto">
            {isLoading ? (
              <div className="flex items-center justify-center py-10">
                <Loader2 className="h-5 w-5 animate-spin text-neutral-400" />
              </div>
            ) : isError ? (
              <div className="px-3 py-8 text-center">
                <p className="text-sm text-neutral-500">Could not load notifications.</p>
                <button
                  type="button"
                  onClick={() => refetch()}
                  className="mt-2 text-xs font-medium text-blue-600 hover:underline"
                >
                  Retry
                </button>
              </div>
            ) : items.length === 0 ? (
              <div className="px-3 py-10 text-center">
                <Bell className="mx-auto mb-2 h-6 w-6 text-neutral-300" />
                <p className="text-sm text-neutral-500">You&apos;re all caught up.</p>
              </div>
            ) : (
              <ul className="divide-y divide-neutral-100">
                {items.map((n) => {
                  const meta = TYPE_META[n.type] ?? {
                    icon: <Bell size={16} />,
                    accent: "text-neutral-600 bg-neutral-100",
                  };
                  return (
                    <li key={n.id}>
                      <button
                        type="button"
                        onClick={() => onItemClick(n)}
                        className={`flex w-full items-start gap-3 px-3 py-3 text-left hover:bg-neutral-50 ${
                          n.read ? "" : "bg-blue-50/40"
                        }`}
                      >
                        <span
                          className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${meta.accent}`}
                        >
                          {meta.icon}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="flex items-center justify-between gap-2">
                            <span className="truncate text-sm font-medium text-neutral-900">
                              {n.title}
                            </span>
                            <span className="shrink-0 text-[11px] text-neutral-400">
                              {timeAgo(n.createdAt)}
                            </span>
                          </span>
                          <span className="mt-0.5 block truncate text-xs text-neutral-500">
                            {n.message}
                          </span>
                        </span>
                        {!n.read && (
                          <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-blue-500" />
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <div className="border-t px-3 py-2 text-center">
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                router.push("/admin/orders");
              }}
              className="text-xs font-medium text-neutral-500 hover:text-neutral-900"
            >
              View orders
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
