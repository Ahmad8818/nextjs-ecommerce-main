import type {
  OrderStatus,
  PaymentMethodType,
  PaymentStatus,
  Prisma,
  ReturnStatus,
} from "@prisma/client";
import { db } from "@/lib/db";
import { priceCart, type PricedLine } from "@/lib/services/checkout-service";
import { isDealLive } from "@/lib/services/deal-service";
import { resolveDeliveryCharge } from "@/lib/services/delivery-service";
import { CURRENCY } from "@/lib/currency";
import type { AddressInput, CartLineInput } from "@/lib/validations/checkout";

/**
 * Order domain service (Phase 3, Order Rules).
 *
 *  - Every order belongs to a user; customer queries filter by userId (no IDOR).
 *  - Immutable purchase snapshot: per-item price/qty/variant/image + totals +
 *    shipping address are copied at purchase time, never reconstructed from live
 *    Product/Variant.
 *  - Human-readable unique order number: ORD-YYYYMMDD-NNNN (collision-retry).
 *  - Status state machine (no arbitrary transitions) + timeline history.
 *  - Idempotent creation via idempotencyKey (double-submit / retry safe).
 *  - Stock is reserved atomically in the same transaction as order creation
 *    and committed when COD orders are confirmed.
 */

const round2 = (n: number) => Math.round((Number.isFinite(n) ? n : 0) * 100) / 100;

// ── Status state machine ────────────────────────────────────────────────
/** Allowed transitions. Admin drives fulfilment; customer cancel is separate. */
const TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  PENDING: ["PAYMENT_PENDING", "PAYMENT_VERIFIED", "CONFIRMED", "CANCELLED", "PAYMENT_FAILED"],
  PAYMENT_PENDING: ["PAYMENT_VERIFIED", "CONFIRMED", "CANCELLED", "PAYMENT_FAILED"],
  PAYMENT_VERIFIED: ["CONFIRMED", "PROCESSING", "CANCELLED"],
  CONFIRMED: ["PROCESSING", "PACKED", "CANCELLED"],
  PROCESSING: ["PACKED", "SHIPPED", "CANCELLED"],
  PACKED: ["SHIPPED", "CANCELLED"],
  SHIPPED: ["OUT_FOR_DELIVERY", "DELIVERED"],
  OUT_FOR_DELIVERY: ["DELIVERED"],
  DELIVERED: ["RETURN_REQUESTED"],
  CANCELLED: [],
  PAYMENT_FAILED: ["PAYMENT_PENDING", "CANCELLED"],
  RETURN_REQUESTED: ["RETURN_APPROVED", "RETURN_REJECTED"],
  RETURN_APPROVED: ["REFUNDED"],
  RETURN_REJECTED: [],
  REFUNDED: [],
};

export function canTransition(from: OrderStatus, to: OrderStatus): boolean {
  return TRANSITIONS[from]?.includes(to) ?? false;
}

/**
 * When an order enters a return-lifecycle state, the parallel ReturnRequest
 * record must be kept in sync (admin decision + refund). Order states not in
 * this map leave any ReturnRequest untouched.
 */
const RETURN_STATUS_SYNC: Partial<Record<OrderStatus, ReturnStatus>> = {
  RETURN_APPROVED: "APPROVED",
  RETURN_REJECTED: "REJECTED",
  REFUNDED: "REFUNDED",
};

/** The set of statuses an order in `status` may move to (admin UI drives this). */
export function nextTransitions(status: OrderStatus): OrderStatus[] {
  return TRANSITIONS[status] ?? [];
}

/** Customer may cancel only while PENDING or PAYMENT_PENDING (Order Rules). */
export function customerCanCancel(status: OrderStatus): boolean {
  return status === "PENDING" || status === "PAYMENT_PENDING";
}

/** Return requests are allowed only from DELIVERED. */
export function customerCanReturn(status: OrderStatus): boolean {
  return status === "DELIVERED";
}

// ── Order number ────────────────────────────────────────────────────────
function datePrefix(now: Date): string {
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, "0");
  const d = String(now.getUTCDate()).padStart(2, "0");
  return `ORD-${y}${m}${d}`;
}

/**
 * Generate a unique ORD-YYYYMMDD-NNNN. Sequence = (today's order count)+1,
 * with a short collision-retry loop (orderNumber uniqueness is app-enforced).
 */
async function generateOrderNumber(now: Date): Promise<string> {
  const prefix = datePrefix(now);
  const todayCount = await db.order.count({
    where: { orderNumber: { startsWith: prefix } },
  });
  let seq = todayCount + 1;
  for (let attempt = 0; attempt < 20; attempt++) {
    const candidate = `${prefix}-${String(seq).padStart(4, "0")}`;
    const clash = await db.order.findFirst({
      where: { orderNumber: candidate },
      select: { id: true },
    });
    if (!clash) return candidate;
    seq++;
  }
  // Extremely unlikely fallback — keep it unique with a time suffix.
  return `${prefix}-${String(seq).padStart(4, "0")}${now.getUTCMilliseconds()}`;
}

// ── Creation ────────────────────────────────────────────────────────────
export interface CreateOrderArgs {
  userId: string;
  customer: { name: string | null; email: string; phone: string | null };
  items: CartLineInput[];
  shippingAddress: AddressInput;
  paymentMethod: { id: string; type: PaymentMethodType; name: string };
  idempotencyKey: string;
  payer?: { name?: string; phone?: string; reference?: string };
}

export interface CreatedOrder {
  id: string;
  orderNumber: string;
  totalAmount: number;
  currency: string;
  paymentMethodType: PaymentMethodType;
  reused: boolean; // true when returned via idempotency (no new order created)
}

export class CheckoutError extends Error {
  status: number;
  details?: unknown;
  constructor(message: string, status = 400, details?: unknown) {
    super(message);
    this.name = "CheckoutError";
    this.status = status;
    this.details = details;
  }
}

function snapshotAddress(a: AddressInput) {
  return {
    fullName: a.fullName,
    phone: a.phone,
    country: a.country,
    city: a.city,
    area: a.area ?? null,
    addressLine: a.addressLine,
    postalCode: a.postalCode ?? null,
  };
}

/**
 * Create an order (idempotent). Prices the cart server-side, resolves delivery,
 * reserves stock, and writes Order + items + payment + initial history in one
 * transaction. Returns the created (or idempotently-reused) order summary.
 */
export async function createOrder(args: CreateOrderArgs): Promise<CreatedOrder> {
  // 1. Idempotency: an attempt with this key already produced an order?
  const prior = await db.order.findFirst({
    where: { userId: args.userId, idempotencyKey: args.idempotencyKey },
    select: {
      id: true,
      orderNumber: true,
      totalAmount: true,
      currency: true,
      paymentMethodType: true,
    },
  });
  if (prior) {
    return {
      id: prior.id,
      orderNumber: prior.orderNumber ?? "",
      totalAmount: prior.totalAmount ?? 0,
      currency: prior.currency ?? CURRENCY.code,
      paymentMethodType: prior.paymentMethodType ?? args.paymentMethod.type,
      reused: true,
    };
  }

  // 2. Server-authoritative pricing (client prices are ignored entirely).
  const cart = await priceCart(args.items);
  if (cart.lines.length === 0) {
    throw new CheckoutError("Your cart is empty.", 400);
  }
  if (!cart.valid) {
    throw new CheckoutError(
      cart.issues[0] ?? "Some items are unavailable.",
      409,
      { issues: cart.issues, lines: cart.lines }
    );
  }

  // 3. Delivery from the shipping destination.
  const weightItems = cart.lines.map((line) => ({
    quantity: line.quantity,
    weightKg: line.weightKg ?? 0.5,
  }));
  const delivery = await resolveDeliveryCharge(
    {
      country: args.shippingAddress.country,
      city: args.shippingAddress.city,
    },
    weightItems
  );

  const subtotal = cart.subtotal;
  const discountAmount = cart.discountAmount;
  const deliveryCharge = delivery.charge;
  const totalAmount = round2(subtotal + deliveryCharge);

  const now = new Date();
  const orderNumber = await generateOrderNumber(now);

  // Real-variant reservation lines (synthetic legacy variants have no stock row).
  const reservationLines = cart.lines
    .filter((l) => l.realVariantId)
    .map((l) => ({ variantId: l.realVariantId as string, quantity: l.quantity }));
  const appliedDealIds = Array.from(
    new Set(cart.lines.flatMap((line) => line.appliedDealIds))
  );

  const initialStatus: OrderStatus = "PENDING";
  const paymentStatus: PaymentStatus = "PENDING";

  try {
    const created = await db.$transaction(async (tx) => {
      // 3a. Reserve stock atomically (re-check availability under the tx).
      for (const line of reservationLines) {
        const variant = await tx.productVariant.findUnique({
          where: { id: line.variantId },
        });
        if (!variant || !variant.active) {
          throw new CheckoutError("An item is no longer available.", 409);
        }
        const available = variant.stockQuantity - variant.reservedQuantity;
        if (available < line.quantity) {
          throw new CheckoutError(
            `Only ${Math.max(0, available)} left in stock for ${variant.sku}.`,
            409
          );
        }
        await tx.productVariant.update({
          where: { id: line.variantId },
          data: { reservedQuantity: { increment: line.quantity } },
        });
      }

      // Claim each promotion once per order. The conditional update makes a
      // capped deal safe when several checkouts reach this transaction together.
      for (const dealId of appliedDealIds) {
        const deal = await tx.deal.findUnique({ where: { id: dealId } });
        if (!deal || !isDealLive(deal, now)) {
          throw new CheckoutError("A promotion is no longer available.", 409);
        }
        const claimed = await tx.deal.updateMany({
          where: {
            id: dealId,
            active: true,
            startAt: { lte: now },
            endAt: { gt: now },
            OR: [{ usageLimit: null }, { usageCount: { lt: deal.usageLimit ?? 0 } }],
          },
          data: { usageCount: { increment: 1 } },
        });
        if (claimed.count !== 1) {
          throw new CheckoutError("A promotion has reached its usage limit.", 409);
        }
      }

      // 3b. Create the order with an immutable snapshot.
      const order = await tx.order.create({
        data: {
          orderNumber,
          userId: args.userId,
          idempotencyKey: args.idempotencyKey,
          subtotal,
          discountAmount,
          deliveryCharge,
          totalAmount,
          currency: CURRENCY.code,
          paymentStatus,
          paymentMethodType: args.paymentMethod.type,
          orderStatus: initialStatus,
          shipping: {
            totalWeightKg: delivery.totalWeightKg ?? 0,
            deliveryRatePerKg: delivery.deliveryRatePerKg ?? 0,
            deliveryCharge,
          },
          shippingAddress: snapshotAddress(args.shippingAddress),
          customerName: args.customer.name ?? args.shippingAddress.fullName,
          customerEmail: args.customer.email,
          customerPhone: args.customer.phone ?? args.shippingAddress.phone,
          // Legacy compatibility fields.
          isPaid: false,
          phone: args.shippingAddress.phone,
          address: [
            args.shippingAddress.addressLine,
            args.shippingAddress.city,
            args.shippingAddress.country,
          ]
            .filter(Boolean)
            .join(", "),
          orderItems: {
            create: cart.lines.map((l: PricedLine) => ({
              productId: l.productId || undefined,
              variantId: l.realVariantId ?? undefined,
              productName: l.title,
              sku: l.sku,
              size: l.sizeName,
              color: l.color,
              unitPrice: l.unitPrice,
              weightKg: l.weightKg ?? null,
              quantity: l.quantity,
              discount: round2(l.unitOriginalPrice - l.unitPrice),
              subtotal: l.lineSubtotal,
              image: l.image,
            })),
          },
          statusHistory: {
            create: {
              status: initialStatus,
              message: "Order placed",
              changedBy: args.userId,
            },
          },
          payment: {
            create: {
              method: args.paymentMethod.type,
              status: paymentStatus,
              amount: totalAmount,
              currency: CURRENCY.code,
              payerName: args.payer?.name,
              payerPhone: args.payer?.phone,
              reference: args.payer?.reference,
            },
          },
        },
        select: { id: true, orderNumber: true },
      });

      return order;
    });

    return {
      id: created.id,
      orderNumber: created.orderNumber ?? orderNumber,
      totalAmount,
      currency: CURRENCY.code,
      paymentMethodType: args.paymentMethod.type,
      reused: false,
    };
  } catch (error) {
    if (error instanceof CheckoutError) throw error;
    console.error("[ORDER_CREATE]", error);
    throw new CheckoutError("Could not place your order. Please try again.", 500);
  }
}

// ── Status changes + stock side-effects ─────────────────────────────────
const orderWithItems = {
  orderItems: true,
} satisfies Prisma.OrderInclude;

/** Release the reservations held by an order's real-variant items. */
async function releaseOrderStock(
  tx: Prisma.TransactionClient,
  orderId: string
): Promise<void> {
  const items = await tx.orderItem.findMany({
    where: { orderId, variantId: { not: null } },
    select: { variantId: true, quantity: true },
  });
  for (const item of items) {
    if (!item.variantId || !item.quantity) continue;
    const variant = await tx.productVariant.findUnique({
      where: { id: item.variantId },
    });
    if (!variant) continue;
    await tx.productVariant.update({
      where: { id: item.variantId },
      data: {
        reservedQuantity: Math.max(0, variant.reservedQuantity - item.quantity),
      },
    });
  }
}

/** Commit reservations into real stock decrements (payment confirmed). */
async function commitOrderStock(
  tx: Prisma.TransactionClient,
  orderId: string
): Promise<void> {
  const items = await tx.orderItem.findMany({
    where: { orderId, variantId: { not: null } },
    select: { variantId: true, quantity: true },
  });
  for (const item of items) {
    if (!item.variantId || !item.quantity) continue;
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
}

export interface TransitionArgs {
  status: OrderStatus;
  message?: string;
  changedBy: string; // userId or "SYSTEM"
  paymentStatus?: PaymentStatus;
}

/**
 * Apply a validated status transition + append a timeline entry, running stock
 * side-effects atomically.
 */
export async function transitionOrder(orderId: string, args: TransitionArgs) {
  const order = await db.order.findUnique({ where: { id: orderId } });
  if (!order) throw new CheckoutError("Order not found", 404);
  const from = order.orderStatus ?? "PENDING";

  if (from === args.status) {
    // No-op transition (idempotent re-confirmation) — still record if requested.
    return order;
  }
  if (!canTransition(from, args.status)) {
    throw new CheckoutError(
      `Cannot change order from ${from} to ${args.status}.`,
      409
    );
  }

  return db.$transaction(async (tx) => {
    // Stock side-effects on entering terminal/settled states.
    const releaseStates: OrderStatus[] = ["CANCELLED", "PAYMENT_FAILED"];

    const preCommitStates: OrderStatus[] = ["PENDING", "PAYMENT_PENDING", "PAYMENT_FAILED"];
    const commitStates: OrderStatus[] = ["PAYMENT_VERIFIED", "CONFIRMED"];
    if (preCommitStates.includes(from) && commitStates.includes(args.status)) {
      await commitOrderStock(tx, orderId);
    }
    if (releaseStates.includes(args.status)) {
      await releaseOrderStock(tx, orderId);
    }

    // Keep the ReturnRequest lifecycle in sync with return-related order states.
    const returnSync = RETURN_STATUS_SYNC[args.status];
    if (returnSync) {
      await tx.returnRequest.updateMany({
        where: { orderId },
        data: { status: returnSync },
      });
    }

    const updated = await tx.order.update({
      where: { id: orderId },
      data: {
        orderStatus: args.status,
        ...(args.paymentStatus ? { paymentStatus: args.paymentStatus } : {}),
        ...(args.status === "PAYMENT_VERIFIED" ? { isPaid: true } : {}),
        statusHistory: {
          create: {
            status: args.status,
            message: args.message,
            changedBy: args.changedBy,
          },
        },
      },
      include: orderWithItems,
    });
    return updated;
  });
}

/** Customer-initiated cancellation (ownership + status-rule enforced). */
export async function cancelOrderAsCustomer(
  userId: string,
  orderId: string,
  reason?: string | null
) {
  const order = await db.order.findUnique({ where: { id: orderId } });
  if (!order || order.userId !== userId) {
    throw new CheckoutError("Order not found", 404);
  }
  if (!customerCanCancel(order.orderStatus ?? "PENDING")) {
    throw new CheckoutError(
      "This order can no longer be cancelled.",
      409
    );
  }
  return transitionOrder(orderId, {
    status: "CANCELLED",
    message: reason ? `Cancelled by customer: ${reason}` : "Cancelled by customer",
    changedBy: userId,
    paymentStatus: "FAILED",
  });
}

/**
 * Customer-initiated return request (only from DELIVERED). Creates the
 * ReturnRequest record and moves the order to RETURN_REQUESTED. One request
 * per order (orderId is unique) — a second attempt is rejected.
 */
export async function requestReturn(
  userId: string,
  orderId: string,
  input: { reason: string; note?: string | null; imageUrl?: string | null }
) {
  const order = await db.order.findUnique({
    where: { id: orderId },
    include: { returnRequest: true },
  });
  if (!order || order.userId !== userId) {
    throw new CheckoutError("Order not found", 404);
  }
  if (!customerCanReturn(order.orderStatus ?? "PENDING")) {
    throw new CheckoutError(
      "A return can only be requested for a delivered order.",
      409
    );
  }
  if (order.returnRequest) {
    throw new CheckoutError("A return has already been requested for this order.", 409);
  }

  await db.returnRequest.create({
    data: {
      orderId,
      userId,
      reason: input.reason,
      note: input.note ?? undefined,
      imageUrl: input.imageUrl ?? undefined,
      status: "REQUESTED",
    },
  });

  return transitionOrder(orderId, {
    status: "RETURN_REQUESTED",
    message: `Return requested: ${input.reason}`,
    changedBy: userId,
  });
}

// ── Queries ─────────────────────────────────────────────────────────────
const orderDetailInclude = {
  orderItems: true,
  payment: true,
  statusHistory: { orderBy: { createdAt: "asc" } },
  returnRequest: true,
} satisfies Prisma.OrderInclude;

export async function listUserOrders(
  userId: string,
  opts: { cursor?: string; limit: number; status?: OrderStatus }
) {
  const where: Prisma.OrderWhereInput = {
    userId,
    ...(opts.status ? { orderStatus: opts.status } : {}),
  };
  const rows = await db.order.findMany({
    where,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    include: { orderItems: true, payment: true },
    take: opts.limit + 1,
    ...(opts.cursor ? { cursor: { id: opts.cursor }, skip: 1 } : {}),
  });
  const hasMore = rows.length > opts.limit;
  const page = hasMore ? rows.slice(0, opts.limit) : rows;
  return {
    items: page,
    nextCursor: hasMore ? page[page.length - 1]!.id : null,
    hasMore,
  };
}

export async function getUserOrder(userId: string, orderId: string) {
  const order = await db.order.findUnique({
    where: { id: orderId },
    include: orderDetailInclude,
  });
  if (!order || order.userId !== userId) return null;
  return order;
}

export async function getUserOrderByNumber(userId: string, orderNumber: string) {
  const order = await db.order.findFirst({
    where: { orderNumber, userId },
    include: orderDetailInclude,
  });
  return order ?? null;
}

/** Admin: any order by id (no ownership filter — caller must requireAdmin). */
export async function getOrderForAdmin(orderId: string) {
  return db.order.findUnique({ where: { id: orderId }, include: orderDetailInclude });
}

export interface AdminOrderListOpts {
  cursor?: string;
  limit: number;
  status?: OrderStatus;
  paymentStatus?: PaymentStatus;
  q?: string;
}

/**
 * Admin: paginated list of ALL orders (no ownership filter — caller must
 * requireAdmin). Cursor pagination over the same (createdAt desc, id desc)
 * order as the customer list. Filters: order status, payment status, and a
 * free-text query across order number + customer name/email/phone.
 */
export async function listAllOrders(opts: AdminOrderListOpts) {
  const and: Prisma.OrderWhereInput[] = [];
  if (opts.status) and.push({ orderStatus: opts.status });
  if (opts.paymentStatus) and.push({ paymentStatus: opts.paymentStatus });
  const q = opts.q?.trim();
  if (q) {
    and.push({
      OR: [
        { orderNumber: { contains: q, mode: "insensitive" } },
        { customerName: { contains: q, mode: "insensitive" } },
        { customerEmail: { contains: q, mode: "insensitive" } },
        { customerPhone: { contains: q, mode: "insensitive" } },
      ],
    });
  }
  const where: Prisma.OrderWhereInput = and.length ? { AND: and } : {};

  const rows = await db.order.findMany({
    where,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    include: {
      payment: true,
      orderItems: { select: { id: true, productName: true } },
    },
    take: opts.limit + 1,
    ...(opts.cursor ? { cursor: { id: opts.cursor }, skip: 1 } : {}),
  });
  const hasMore = rows.length > opts.limit;
  const page = hasMore ? rows.slice(0, opts.limit) : rows;
  return {
    items: page,
    nextCursor: hasMore ? page[page.length - 1]!.id : null,
    hasMore,
  };
}
