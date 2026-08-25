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
  ArrowRight,
  ShieldAlert,
} from "lucide-react";
import RevenueChart from "./_components/revenue-chart";
import { Button } from "@/components/ui/button";
import Spinner from "@/components/Spinner";
import StatusBadge from "@/components/orders/status-badge";
import { formatCurrency } from "@/lib/currency";
import formatDate from "@/app/utils/formateDate";
import AdminHeader from "@/components/admin/ui/admin-header";
import AdminStatCard from "@/components/admin/ui/admin-stat-card";
import AdminBadge from "@/components/admin/ui/admin-badge";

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

const paymentTone: Record<string, "success" | "warning" | "danger" | "neutral" | "info"> = {
  PAID: "success",
  VERIFIED: "success",
  SUBMITTED: "info",
  PENDING: "warning",
  REJECTED: "danger",
  FAILED: "danger",
  REFUNDED: "neutral",
};

/** Action required alert card with visual count. */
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
  return (
    <Link
      href={href}
      className={`flex items-center justify-between rounded-2xl border p-4 transition-all duration-150 ${
        active
          ? danger
            ? "border-red-200 bg-red-50/70 text-red-900 shadow-sm hover:border-red-300"
            : "border-amber-200 bg-amber-50/70 text-amber-900 shadow-sm hover:border-amber-300"
          : "border-neutral-200/80 bg-white text-neutral-600 hover:border-neutral-300 hover:bg-neutral-50"
      }`}
    >
      <div className="space-y-0.5">
        <span className="text-xs font-bold uppercase tracking-wider block opacity-80">{label}</span>
        <span className="text-2xl font-extrabold tracking-tight">{count}</span>
      </div>
      <div
        className={`p-2 rounded-xl ${
          active ? (danger ? "bg-red-100 text-red-700" : "bg-amber-100 text-amber-800") : "bg-neutral-100 text-neutral-400"
        }`}
      >
        <ArrowRight size={16} />
      </div>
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
      <div>
        <AdminHeader
          title="Dashboard"
          description="Revenue, orders and stock at a glance — plus what needs your attention."
        />
        <div className="flex justify-center py-20">
          <Spinner />
        </div>
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div>
        <AdminHeader
          title="Dashboard"
          description="Revenue, orders and stock at a glance — plus what needs your attention."
        />
        <div className="flex flex-col items-center gap-3 py-20 rounded-2xl border border-neutral-200 bg-white p-8 text-center shadow-card max-w-md mx-auto">
          <ShieldAlert size={40} className="text-red-500" />
          <p className="text-sm font-semibold text-neutral-900">Could not load operational dashboard data.</p>
          <Button size="sm" variant="outline" onClick={() => refetch()} className="rounded-full">
            Retry
          </Button>
        </div>
      </div>
    );
  }

  const { kpis } = data;

  return (
    <div className="space-y-8">
      <AdminHeader
        title="Dashboard"
        description="Operational overview of revenue, orders, inventory alerts, and customer activity."
      />

      {/* Headline KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <AdminStatCard
          label="Total Revenue"
          value={formatCurrency(kpis.revenue)}
          subtitle={`${kpis.paidOrders} paid order${kpis.paidOrders === 1 ? "" : "s"}`}
          icon={CreditCard}
        />
        <AdminStatCard
          label="Total Orders"
          value={String(kpis.totalOrders)}
          subtitle={`${kpis.pendingOrders} awaiting fulfillment`}
          icon={ShoppingCart}
        />
        <AdminStatCard
          label="Registered Customers"
          value={String(kpis.customers)}
          subtitle="Total customer accounts"
          icon={Users}
        />
        <AdminStatCard
          label="Products Sold"
          value={String(kpis.productsSold)}
          subtitle="Units across completed sales"
          icon={Package}
        />
      </div>

      {/* Action Required Banner */}
      <div className="space-y-3">
        <h2 className="text-xs font-bold uppercase tracking-wider text-neutral-500">
          Needs Immediate Attention
        </h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <AlertTile
            label="Pending Orders"
            count={kpis.pendingOrders}
            href="/admin/orders"
          />
          <AlertTile
            label="Payments to Verify"
            count={kpis.paymentsToVerify}
            href="/admin/orders"
          />
          <AlertTile
            label="Low Stock Items"
            count={kpis.lowStock}
            href="/admin/inventory"
          />
          <AlertTile
            label="Out of Stock"
            count={kpis.outOfStock}
            href="/admin/inventory"
            danger
          />
          <AlertTile
            label="Return Requests"
            count={kpis.pendingReturns}
            href="/admin/returns"
          />
        </div>
      </div>

      {/* Revenue Chart Card */}
      <div className="rounded-2xl border border-neutral-200/80 bg-white p-6 shadow-card space-y-4">
        <div className="flex items-center justify-between border-b border-neutral-100 pb-4">
          <div>
            <h2 className="text-lg font-bold text-neutral-900 tracking-tight">Revenue Analytics</h2>
            <p className="text-xs text-neutral-500">Monthly revenue trends for the current year</p>
          </div>
          <div className="p-2 rounded-xl bg-neutral-100 text-neutral-700">
            <TrendingUp size={18} />
          </div>
        </div>
        <RevenueChart data={data.monthlyRevenue} />
      </div>

      {/* Recent Orders & Top Products Grid */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Recent Orders */}
        <div className="lg:col-span-2 rounded-2xl border border-neutral-200/80 bg-white p-6 shadow-card space-y-4">
          <div className="flex items-center justify-between border-b border-neutral-100 pb-4">
            <div>
              <h2 className="text-lg font-bold text-neutral-900 tracking-tight">Recent Orders</h2>
              <p className="text-xs text-neutral-500">Latest customer store orders</p>
            </div>
            <Link
              href="/admin/orders"
              className="text-xs font-bold text-neutral-900 hover:underline flex items-center gap-1"
            >
              <span>View All Orders</span>
              <ArrowRight size={14} />
            </Link>
          </div>

          {data.recentOrders.length === 0 ? (
            <p className="py-12 text-center text-sm text-neutral-400">No orders placed yet.</p>
          ) : (
            <div className="divide-y divide-neutral-100">
              {data.recentOrders.map((o) => (
                <Link
                  key={o.id}
                  href={`/admin/orders/${o.id}`}
                  className="flex items-center justify-between gap-3 py-3.5 transition-colors hover:bg-neutral-50/80 rounded-xl px-2 -mx-2"
                >
                  <div className="min-w-0 space-y-0.5">
                    <p className="truncate text-sm font-bold text-neutral-900">
                      {o.orderNumber ?? "—"}
                    </p>
                    <p className="truncate text-xs text-neutral-500">
                      {o.customerName || "Guest Customer"} · {formatDate(o.createdAt)}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2.5">
                    {o.paymentStatus && (
                      <AdminBadge variant={paymentTone[o.paymentStatus] ?? "neutral"}>
                        {o.paymentStatus}
                      </AdminBadge>
                    )}
                    <StatusBadge status={o.orderStatus} />
                    <span className="w-24 text-right text-sm font-extrabold text-neutral-900">
                      {o.totalAmount != null ? formatCurrency(o.totalAmount) : "—"}
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>

        {/* Side Column: Top Products & Low Stock */}
        <div className="space-y-6">
          {/* Top Products */}
          <div className="rounded-2xl border border-neutral-200/80 bg-white p-6 shadow-card space-y-4">
            <h2 className="text-lg font-bold text-neutral-900 tracking-tight border-b border-neutral-100 pb-3">
              Top Products
            </h2>
            {data.topProducts.length === 0 ? (
              <p className="py-8 text-center text-sm text-neutral-400">No product sales yet.</p>
            ) : (
              <ol className="space-y-3">
                {data.topProducts.map((p, i) => (
                  <li key={`${p.name}-${i}`} className="flex items-center gap-3">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-neutral-100 text-xs font-extrabold text-neutral-700">
                      {i + 1}
                    </span>
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <p className="truncate text-sm font-bold text-neutral-900">{p.name}</p>
                      <p className="text-xs text-neutral-500 font-medium">
                        {p.quantity} sold · <span className="text-neutral-900 font-bold">{formatCurrency(p.revenue)}</span>
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </div>

          {/* Low Stock Warning Card */}
          <div className="rounded-2xl border border-neutral-200/80 bg-white p-6 shadow-card space-y-4">
            <div className="flex items-center justify-between border-b border-neutral-100 pb-3">
              <h2 className="text-lg font-bold text-neutral-900 tracking-tight flex items-center gap-2">
                <AlertTriangle size={18} className="text-amber-600" />
                <span>Low Stock</span>
              </h2>
              <Link href="/admin/inventory" className="text-xs font-bold text-neutral-900 hover:underline">
                Manage
              </Link>
            </div>
            {data.lowStockItems.length === 0 ? (
              <p className="py-6 text-center text-xs font-medium text-emerald-600 bg-emerald-50 p-3 rounded-xl border border-emerald-200/60">
                All catalog inventory items are well stocked.
              </p>
            ) : (
              <ul className="space-y-3">
                {data.lowStockItems.map((v) => (
                  <li key={v.id} className="flex items-center justify-between gap-2">
                    <div className="min-w-0 space-y-0.5">
                      <p className="truncate text-sm font-semibold text-neutral-900">{v.productTitle}</p>
                      <p className="truncate text-xs text-neutral-500">
                        {[v.sizeName, v.color].filter(Boolean).join(" · ") || v.sku}
                      </p>
                    </div>
                    <AdminBadge variant={v.status === "out" ? "danger" : "warning"}>
                      {v.available} left
                    </AdminBadge>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default AdminPage;

