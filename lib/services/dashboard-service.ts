import type { OrderStatus } from "@prisma/client";
import { db } from "@/lib/db";
import {
  inventoryAlertCounts,
  listInventory,
  type InventoryRow,
} from "@/lib/services/inventory-service";
import { pendingReturnCount } from "@/lib/services/return-service";

/**
 * Admin operations dashboard (Phase 4, Chunk 5).
 *
 * A single server-side aggregator that powers the admin landing page: headline
 * KPIs (revenue, orders, customers, products sold, pending orders/payments,
 * low/out-of-stock, pending returns), a monthly revenue series for the chart,
 * and the "needs attention" sections (recent orders, top products, low stock).
 *
 * Revenue and "products sold" count only PAID orders (isPaid = true) that were
 * not later cancelled/refunded — the money actually earned. Reuses the bounded
 * inventory scan (inventoryAlertCounts, AD-12) and the returns queue count so
 * there is one source of truth per metric.
 */

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

/** Orders that count as realised revenue: paid, not cancelled/refunded. */
const REVENUE_EXCLUDED: OrderStatus[] = ["CANCELLED", "REFUNDED", "RETURN_APPROVED"];

/**
 * A "realised sale" — a paid order whose money we actually kept (not cancelled,
 * refunded, or approved for return). Every revenue/units metric filters on this
 * same rule so the headline revenue, products-sold count, monthly chart, and
 * top-products list can never disagree (CLAUDE.md: one source of truth per metric).
 */
const REALISED_ORDER_WHERE = {
  isPaid: true,
  orderStatus: { notIn: REVENUE_EXCLUDED },
};

/** Orders awaiting a first admin action (freshly placed, not yet processed). */
const PENDING_ORDER_STATUSES: OrderStatus[] = ["PENDING", "PAYMENT_PENDING"];

export interface DashboardStats {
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
    orderStatus: OrderStatus | null;
    paymentStatus: string | null;
    createdAt: Date;
  }[];
  topProducts: { name: string; quantity: number; revenue: number }[];
  lowStockItems: InventoryRow[];
}

/**
 * Current-year paid revenue in 12 monthly buckets for the chart.
 *
 * Each month is a bounded, index-backed aggregate (`@@index([isPaid, createdAt])`)
 * that sums `totalAmount` **in the database** — we never materialise a year of
 * order rows in Node just to sum them (Performance Rules: bounded queries,
 * projections, no unbounded "all orders" load). The 12 aggregates run
 * concurrently, so wall-clock stays ~one round-trip even as order volume grows.
 * `Date.UTC(year, 12, 1)` correctly rolls into next-year Jan 1, so December's
 * upper bound is right.
 */
async function monthlyRevenueSeries(): Promise<{ name: string; total: number }[]> {
  const year = new Date().getUTCFullYear();

  const totals = await Promise.all(
    MONTHS.map((_name, month) => {
      const gte = new Date(Date.UTC(year, month, 1));
      const lt = new Date(Date.UTC(year, month + 1, 1));
      return db.order
        .aggregate({
          _sum: { totalAmount: true },
          where: { ...REALISED_ORDER_WHERE, createdAt: { gte, lt } },
        })
        .then((agg) => Math.round(agg._sum.totalAmount ?? 0));
    })
  );

  // Whole rupees for a clean axis.
  return MONTHS.map((name, i) => ({ name, total: totals[i] }));
}

/** Top products by units sold across paid orders (immutable snapshot names). */
async function topSellingProducts(): Promise<
  { name: string; quantity: number; revenue: number }[]
> {
  const grouped = await db.orderItem.groupBy({
    by: ["productName"],
    where: { order: REALISED_ORDER_WHERE },
    _sum: { quantity: true, subtotal: true },
    orderBy: { _sum: { quantity: "desc" } },
    take: 5,
  });
  return grouped
    .filter((g) => (g._sum.quantity ?? 0) > 0)
    .map((g) => ({
      name: g.productName ?? "(unnamed product)",
      quantity: g._sum.quantity ?? 0,
      revenue: Math.round(g._sum.subtotal ?? 0),
    }));
}

/**
 * Compute the full dashboard payload. Caller must requireAdmin. Independent
 * queries run concurrently; each metric has exactly one owner.
 */
export async function getDashboardStats(): Promise<DashboardStats> {
  const [
    revenueAgg,
    totalOrders,
    paidOrders,
    pendingOrders,
    paymentsToVerify,
    customers,
    soldAgg,
    alerts,
    pendingReturns,
    monthlyRevenue,
    recentOrders,
    topProducts,
    lowScan,
  ] = await Promise.all([
    db.order.aggregate({
      _sum: { totalAmount: true },
      where: REALISED_ORDER_WHERE,
    }),
    db.order.count(),
    db.order.count({ where: { isPaid: true } }),
    db.order.count({ where: { orderStatus: { in: PENDING_ORDER_STATUSES } } }),
    db.order.count({ where: { paymentStatus: "SUBMITTED" } }),
    db.user.count(),
    db.orderItem.aggregate({
      _sum: { quantity: true },
      where: { order: REALISED_ORDER_WHERE },
    }),
    inventoryAlertCounts(),
    pendingReturnCount(),
    monthlyRevenueSeries(),
    db.order.findMany({
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: 6,
      select: {
        id: true,
        orderNumber: true,
        customerName: true,
        totalAmount: true,
        orderStatus: true,
        paymentStatus: true,
        createdAt: true,
      },
    }),
    topSellingProducts(),
    listInventory({ filter: "low", limit: 5 }),
  ]);

  return {
    kpis: {
      revenue: Math.round(revenueAgg._sum.totalAmount ?? 0),
      totalOrders,
      paidOrders,
      pendingOrders,
      paymentsToVerify,
      customers,
      productsSold: soldAgg._sum.quantity ?? 0,
      lowStock: alerts.low,
      outOfStock: alerts.out,
      pendingReturns,
    },
    monthlyRevenue,
    recentOrders,
    topProducts,
    lowStockItems: lowScan.items.slice(0, 5),
  };
}
