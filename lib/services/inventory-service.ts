import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { createNotification } from "@/lib/services/notification-service";

/**
 * Inventory + stock-reservation foundation.
 *
 * Availability = stockQuantity - reservedQuantity. Reservation increments
 * `reservedQuantity` so concurrent checkouts can't oversell; commit (on
 * payment/fulfilment) decrements both; release (on cancel/expiry) frees the
 * reservation. Reserve/commit run inside an interactive transaction so a
 * multi-item order is all-or-nothing (Order Rules: idempotency + stock
 * concurrency). Wired into checkout in Phase 3.
 */

export class InsufficientStockError extends Error {
  code = "INSUFFICIENT_STOCK" as const;
  variantId: string;
  constructor(variantId: string, message = "Insufficient stock") {
    super(message);
    this.name = "InsufficientStockError";
    this.variantId = variantId;
  }
}

export interface StockLine {
  variantId: string;
  quantity: number;
}

/** Reserve stock for each line atomically. Throws InsufficientStockError. */
export async function reserveStock(items: StockLine[]): Promise<void> {
  if (items.length === 0) return;
  await db.$transaction(async (tx) => {
    for (const item of items) {
      const variant = await tx.productVariant.findUnique({
        where: { id: item.variantId },
      });
      if (!variant || !variant.active) {
        throw new InsufficientStockError(item.variantId, "This item is no longer available");
      }
      const available = variant.stockQuantity - variant.reservedQuantity;
      if (available < item.quantity) {
        throw new InsufficientStockError(
          item.variantId,
          `Only ${Math.max(0, available)} left in stock`
        );
      }
      await tx.productVariant.update({
        where: { id: item.variantId },
        data: { reservedQuantity: { increment: item.quantity } },
      });
    }
  });
}

/** Release previously reserved stock (order cancelled / reservation expired). */
export async function releaseStock(items: StockLine[]): Promise<void> {
  if (items.length === 0) return;
  await db.$transaction(async (tx) => {
    for (const item of items) {
      const variant = await tx.productVariant.findUnique({
        where: { id: item.variantId },
      });
      if (!variant) continue;
      const nextReserved = Math.max(0, variant.reservedQuantity - item.quantity);
      await tx.productVariant.update({
        where: { id: item.variantId },
        data: { reservedQuantity: nextReserved },
      });
    }
  });
}

/** Commit a reservation into an actual stock decrement (payment/fulfilment). */
export async function commitStock(items: StockLine[]): Promise<void> {
  if (items.length === 0) return;
  await db.$transaction(async (tx) => {
    for (const item of items) {
      const variant = await tx.productVariant.findUnique({
        where: { id: item.variantId },
      });
      if (!variant) continue;
      await tx.productVariant.update({
        where: { id: item.variantId },
        data: {
          stockQuantity: Math.max(0, variant.stockQuantity - item.quantity),
          reservedQuantity: Math.max(0, variant.reservedQuantity - item.quantity),
        },
      });
    }
  });
  // After a real stock decrement (a paid/fulfilled sale) re-check thresholds and
  // raise LOW_STOCK / OUT_OF_STOCK admin notifications. Best-effort, deduped.
  for (const item of items) {
    await maybeNotifyStock(item.variantId);
  }
}

/** Admin: directly set a variant's stock/threshold/active flags. */
export async function setVariantStock(
  variantId: string,
  data: { stockQuantity?: number; lowStockThreshold?: number; active?: boolean }
) {
  const variant = await db.productVariant.update({
    where: { id: variantId },
    data,
  });
  // Raising or lowering stock can cross a threshold — re-check and notify.
  await maybeNotifyStock(variantId);
  return variant;
}

// ── Admin inventory view + notifications ──────────────────────────────────

/**
 * Availability of a variant = physical stock minus what's reserved by active
 * (unpaid) checkouts. This is the number the admin should react to.
 */
export function availableOf(v: { stockQuantity: number; reservedQuantity: number }): number {
  return v.stockQuantity - v.reservedQuantity;
}

export type StockStatus = "ok" | "low" | "out";

export function stockStatus(v: {
  stockQuantity: number;
  reservedQuantity: number;
  lowStockThreshold: number;
}): StockStatus {
  const available = availableOf(v);
  if (available <= 0) return "out";
  if (available <= v.lowStockThreshold) return "low";
  return "ok";
}

export interface InventoryRow {
  id: string;
  productId: string;
  productTitle: string;
  sku: string;
  sizeName: string | null;
  color: string | null;
  stockQuantity: number;
  reservedQuantity: number;
  available: number;
  lowStockThreshold: number;
  active: boolean;
  status: StockStatus;
}

const inventoryInclude = {
  product: { select: { id: true, title: true } },
} satisfies Prisma.ProductVariantInclude;

function toRow(v: Prisma.ProductVariantGetPayload<{ include: typeof inventoryInclude }>): InventoryRow {
  return {
    id: v.id,
    productId: v.productId,
    productTitle: v.product?.title ?? "(deleted product)",
    sku: v.sku,
    sizeName: v.sizeName ?? null,
    color: v.color ?? null,
    stockQuantity: v.stockQuantity,
    reservedQuantity: v.reservedQuantity,
    available: availableOf(v),
    lowStockThreshold: v.lowStockThreshold,
    active: v.active,
    status: stockStatus(v),
  };
}

export interface InventoryListOpts {
  filter: "all" | "low" | "out";
  cursor?: string;
  limit: number;
  q?: string;
}

/**
 * Bounded scan cap for the low/out "alert" views. Because availability
 * (stock − reserved ≤ threshold) is a field-to-field comparison MongoDB/Prisma
 * can't express in a `where`, low/out are computed in memory over a capped scan
 * ordered by lowest stock first (so the worst-off items surface first). `all`
 * uses proper DB cursor pagination. See AD-12.
 */
export const INVENTORY_SCAN_CAP = 500;

export interface InventoryListResult {
  items: InventoryRow[];
  nextCursor: string | null;
  hasMore: boolean;
  capped: boolean;
}

export async function listInventory(opts: InventoryListOpts): Promise<InventoryListResult> {
  const q = opts.q?.trim();
  const where: Prisma.ProductVariantWhereInput = q
    ? {
        OR: [
          { sku: { contains: q, mode: "insensitive" } },
          { color: { contains: q, mode: "insensitive" } },
          { product: { is: { title: { contains: q, mode: "insensitive" } } } },
        ],
      }
    : {};

  if (opts.filter === "all") {
    const rows = await db.productVariant.findMany({
      where,
      orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
      include: inventoryInclude,
      take: opts.limit + 1,
      ...(opts.cursor ? { cursor: { id: opts.cursor }, skip: 1 } : {}),
    });
    const hasMore = rows.length > opts.limit;
    const page = hasMore ? rows.slice(0, opts.limit) : rows;
    return {
      items: page.map(toRow),
      nextCursor: hasMore ? page[page.length - 1]!.id : null,
      hasMore,
      capped: false,
    };
  }

  // low / out: bounded alert scan, lowest available stock first, filter in memory.
  const rows = await db.productVariant.findMany({
    where,
    orderBy: [{ stockQuantity: "asc" }, { id: "asc" }],
    include: inventoryInclude,
    take: INVENTORY_SCAN_CAP + 1,
  });
  const capped = rows.length > INVENTORY_SCAN_CAP;
  const scanned = capped ? rows.slice(0, INVENTORY_SCAN_CAP) : rows;
  const items = scanned
    .map(toRow)
    .filter((r) => (opts.filter === "out" ? r.status === "out" : r.status === "low"));
  return { items, nextCursor: null, hasMore: false, capped };
}

/** Count variants at/below threshold and out of stock — dashboard KPI helper. */
export async function inventoryAlertCounts(): Promise<{ low: number; out: number }> {
  const rows = await db.productVariant.findMany({
    where: {},
    orderBy: [{ stockQuantity: "asc" }, { id: "asc" }],
    select: { stockQuantity: true, reservedQuantity: true, lowStockThreshold: true },
    take: INVENTORY_SCAN_CAP,
  });
  let low = 0;
  let out = 0;
  for (const r of rows) {
    const s = stockStatus(r);
    if (s === "out") out++;
    else if (s === "low") low++;
  }
  return { low, out };
}

/**
 * Best-effort: raise a LOW_STOCK / OUT_OF_STOCK admin notification for a variant
 * if it has crossed its threshold. Deduped by (type, entityId=variantId) while
 * unread (see notification-service). Never throws into the caller's flow.
 */
export async function maybeNotifyStock(variantId: string): Promise<void> {
  try {
    const v = await db.productVariant.findUnique({
      where: { id: variantId },
      include: { product: { select: { title: true } } },
    });
    if (!v) return;
    const status = stockStatus(v);
    if (status === "ok") return;

    const label = [v.product?.title, v.sizeName, v.color].filter(Boolean).join(" · ") || v.sku;
    if (status === "out") {
      await createNotification({
        type: "OUT_OF_STOCK",
        title: "Out of stock",
        message: `${label} is out of stock.`,
        link: "/admin/inventory",
        entityId: variantId,
      });
    } else {
      await createNotification({
        type: "LOW_STOCK",
        title: "Low stock",
        message: `${label} is low on stock (${availableOf(v)} left).`,
        link: "/admin/inventory",
        entityId: variantId,
      });
    }
  } catch (error) {
    console.error("[INVENTORY_NOTIFY]", error);
  }
}
