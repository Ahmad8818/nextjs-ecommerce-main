"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import axios from "axios";
import {
  CreditCard,
  ShoppingCart,
  Users,
  Package,
  Clock,
  AlertTriangle,
  RotateCcw,
  PackageX,
  TrendingUp,
} from "lucide-react";
import TitleHeader from "../_components/title-header";
import RevenueChart from "./_components/revenue-chart";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import Spinner from "@/components/Spinner";
import StatusBadge from "@/components/orders/status-badge";
import { formatCurrency } from "@/lib/currency";
import formatDate from "@/app/utils/formateDate";

interface DashboardData {
  kpis: {
    revenue: number;
    totalOrders: number;
    paidOrders: number;
    pendingOrders: number;
    paymentsToVerify: number;
    customers: number;
    productsSold: number;
    lowStock: number;
    outOfStock: number;
    pendingReturns: number;
  };
  monthlyRevenue: { name: string; total: number }[];
  recentOrders: {
    id: string;
    orderNumber: string | null;
    customerName: string | null;
    totalAmount: number | null;
    orderStatus: string | null;
    paymentStatus: string | null;
    createdAt: string;
  }[];
  topProducts: { name: string; quantity: number; revenue: number }[];
  lowStockItems: {
    id: string;
    productTitle: string;
    sku: string;
    sizeName: string | null;
    color: string | null;
    available: number;
    status: "ok" | "low" | "out";
  }[];
}

const paymentTone: Record<string, string> = {
  PAID: "bg-emerald-100 text-emerald-800",
  VERIFIED: "bg-emerald-100 text-emerald-800",
  SUBMITTED: "bg-sky-100 text-sky-800",
  PENDING: "bg-amber-100 text-amber-800",
  REJECTED: "bg-red-100 text-red-700",
  FAILED: "bg-red-100 text-red-700",
  REFUNDED: "bg-neutral-100 text-neutral-600",
};

const StatCard = ({
  title,
  value,
  icon,
  hint,
}: {
  title: string;
  value: string;
  icon: React.ReactNode;
  hint?: string;
}) => (
  <Card>
    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
      <CardTitle className="text-sm font-medium text-muted-foreground">
        {title}
      </CardTitle>
      {icon}
    </CardHeader>
    <CardContent className="pb-4">
      <div className="text-2xl font-bold">{value}</div>
      {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
    </CardContent>
  </Card>
);

/** A small alert tile that turns amber/red when it has a non-zero count. */
const AlertTile = ({
  label,
  count,
  href,
  danger,
}: {
  label: string;
  count: number;
  href: string;
  danger?: boolean;
}) => {
  const active = count > 0;
  const tone = active
    ? danger
      ? "border-red-200 bg-red-50 text-red-700 hover:bg-red-100"
      : "border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100"
    : "border-neutral-200 bg-white text-neutral-500 hover:bg-neutral-50";
  return (
    <Link
      href={href}
      className={`flex items-center justify-between rounded-lg border px-4 py-3 transition ${tone}`}
    >
      <span className="text-sm font-medium">{label}</span>
      <span className="text-lg font-bold">{count}</span>
    </Link>
  );
};

const AdminPage = () => {
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["admin-dashboard"],
    queryFn: async () => {
      const { data } = await axios.get("/api/admin/dashboard");
      return data as DashboardData;
    },
  });

  if (isLoading) {
    return (
      <div className="p-4 mt-2 w-full max-w-6xl mx-auto">
        <TitleHeader title="Dashboard" description="Overview of your store" />
        <div className="flex justify-center py-20">
          <Spinner />
        </div>
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="p-4 mt-2 w-full max-w-6xl mx-auto">
        <TitleHeader title="Dashboard" description="Overview of your store" />
        <div className="flex flex-col items-center gap-3 py-20">
          <p>Something went wrong loading the dashboard.</p>
          <Button variant="outline" onClick={() => refetch()}>
            Retry
          </Button>
        </div>
      </div>
    );
  }

  const { kpis } = data;

  return (
    <div className="p-4 mt-2 w-full max-w-6xl mx-auto">
      <TitleHeader
        title="Dashboard"
        description="Revenue, orders and stock at a glance — plus what needs your attention."
      />

      {/* Headline KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Revenue"
          value={formatCurrency(kpis.revenue)}
          hint={`${kpis.paidOrders} paid order${kpis.paidOrders === 1 ? "" : "s"}`}
          icon={<CreditCard className="h-4 w-4 text-muted-foreground" />}
        />
        <StatCard
          title="Total Orders"
          value={String(kpis.totalOrders)}
          hint={`${kpis.pendingOrders} awaiting action`}
          icon={<ShoppingCart className="h-4 w-4 text-muted-foreground" />}
        />
        <StatCard
          title="Customers"
          value={String(kpis.customers)}
          icon={<Users className="h-4 w-4 text-muted-foreground" />}
        />
        <StatCard
          title="Products Sold"
          value={String(kpis.productsSold)}
          hint="Units across completed sales"
          icon={<Package className="h-4 w-4 text-muted-foreground" />}
        />
      </div>

      {/* Needs attention */}
      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <AlertTile
          label="Pending orders"
          count={kpis.pendingOrders}
          href="/admin/orders"
        />
        <AlertTile
          label="Payments to verify"
          count={kpis.paymentsToVerify}
          href="/admin/orders"
        />
        <AlertTile
          label="Low stock"
          count={kpis.lowStock}
          href="/admin/inventory"
        />
        <AlertTile
          label="Out of stock"
          count={kpis.outOfStock}
          href="/admin/inventory"
          danger
        />
        <AlertTile
          label="Return requests"
          count={kpis.pendingReturns}
          href="/admin/returns"
        />
      </div>

      {/* Revenue chart */}
      <Card className="mt-4">
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Revenue this year</CardTitle>
          <TrendingUp className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <RevenueChart data={data.monthlyRevenue} />
        </CardContent>
      </Card>

      {/* Recent orders + side panels */}
      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Recent orders</CardTitle>
            <Link
              href="/admin/orders"
              className="text-sm font-medium text-sky-700 hover:underline"
            >
              View all
            </Link>
          </CardHeader>
          <CardContent>
            {data.recentOrders.length === 0 ? (
              <p className="py-8 text-center text-sm text-gray-500">No orders yet.</p>
            ) : (
              <div className="divide-y">
                {data.recentOrders.map((o) => (
                  <Link
                    key={o.id}
                    href={`/admin/orders/${o.id}`}
                    className="flex items-center justify-between gap-3 py-3 transition hover:bg-neutral-50"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-medium">
                        {o.orderNumber ?? "—"}
                      </p>
                      <p className="truncate text-xs text-gray-500">
                        {o.customerName || "Guest"} · {formatDate(o.createdAt)}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      {o.paymentStatus && (
                        <span
                          className={`hidden rounded px-2 py-0.5 text-xs font-medium sm:inline ${
                            paymentTone[o.paymentStatus] ??
                            "bg-neutral-100 text-neutral-600"
                          }`}
                        >
                          {o.paymentStatus}
                        </span>
                      )}
                      <StatusBadge status={o.orderStatus} />
                      <span className="w-24 text-right text-sm font-semibold">
                        {o.totalAmount != null ? formatCurrency(o.totalAmount) : "—"}
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <div className="flex flex-col gap-4">
          <Card>
            <CardHeader>
              <CardTitle>Top products</CardTitle>
            </CardHeader>
            <CardContent>
              {data.topProducts.length === 0 ? (
                <p className="py-6 text-center text-sm text-gray-500">
                  No sales yet.
                </p>
              ) : (
                <ol className="space-y-3">
                  {data.topProducts.map((p, i) => (
                    <li key={`${p.name}-${i}`} className="flex items-center gap-3">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-neutral-100 text-xs font-semibold text-neutral-600">
                        {i + 1}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">{p.name}</p>
                        <p className="text-xs text-gray-500">
                          {p.quantity} sold · {formatCurrency(p.revenue)}
                        </p>
                      </div>
                    </li>
                  ))}
                </ol>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="flex items-center gap-2">
                {kpis.outOfStock > 0 ? (
                  <PackageX className="h-4 w-4 text-red-600" />
                ) : (
                  <AlertTriangle className="h-4 w-4 text-amber-600" />
                )}
                Low stock
              </CardTitle>
              <Link
                href="/admin/inventory"
                className="text-sm font-medium text-sky-700 hover:underline"
              >
                Manage
              </Link>
            </CardHeader>
            <CardContent>
              {data.lowStockItems.length === 0 ? (
                <p className="py-6 text-center text-sm text-gray-500">
                  Everything is well stocked.
                </p>
              ) : (
                <ul className="space-y-3">
                  {data.lowStockItems.map((v) => (
                    <li key={v.id} className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium">
                          {v.productTitle}
                        </p>
                        <p className="truncate text-xs text-gray-500">
                          {[v.sizeName, v.color].filter(Boolean).join(" · ") || v.sku}
                        </p>
                      </div>
                      <span
                        className={`shrink-0 rounded px-2 py-0.5 text-xs font-semibold ${
                          v.status === "out"
                            ? "bg-red-100 text-red-700"
                            : "bg-amber-100 text-amber-800"
                        }`}
                      >
                        {v.available} left
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
};

export default AdminPage;
