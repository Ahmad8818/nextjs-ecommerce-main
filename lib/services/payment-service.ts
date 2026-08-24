import type { PaymentMethod, PaymentMethodType, Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { stripe } from "@/lib/stripe";
import { CURRENCY } from "@/lib/currency";
import { deleteByPublicId } from "@/lib/cloudinary";
import { transitionOrder, CheckoutError } from "@/lib/services/order-service";
import type {
  PaymentMethodCreateInput,
  PaymentMethodUpdateInput,
} from "@/lib/validations/store";

/**
 * Payment methods + gateway integration (Phase 3, Payment Rules).
 *
 *  - Methods are admin-managed DATA, never hardcoded in the client. Checkout
 *    lists only ENABLED methods (Phase 4 builds the management UI).
 *  - Manual methods (JazzCash/Easypaisa/Bank) expose only customer-facing
 *    fields (account title/number, QR, instructions). Gateway credentials
 *    (merchantId/paymentId) stay server-side.
 *  - Stripe uses HOSTED Checkout with SERVER-CALCULATED totals; the webhook is
 *    the authoritative confirmation (never the success URL).
 */

/** Client-safe payment method shape (secrets stripped). */
export interface PublicPaymentMethod {
  id: string;
  name: string;
  type: PaymentMethodType;
  logoUrl: string | null;
  qrUrl: string | null;
  accountTitle: string | null;
  accountNumber: string | null;
  instructions: string | null;
  sortOrder: number;
}

export function isManualMethod(type: PaymentMethodType): boolean {
  return type !== "STRIPE";
}

function toPublic(m: PaymentMethod): PublicPaymentMethod {
  return {
    id: m.id,
    name: m.name,
    type: m.type,
    logoUrl: m.logoUrl,
    qrUrl: m.qrUrl,
    accountTitle: m.accountTitle,
    accountNumber: m.accountNumber,
    instructions: m.instructions,
    sortOrder: m.sortOrder,
  };
}

export async function listEnabledPaymentMethods(): Promise<PublicPaymentMethod[]> {
  const methods = await db.paymentMethod.findMany({
    where: { enabled: true },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
  });
  return methods.map(toPublic);
}

/** Full row for server use (order creation) — validates it's enabled. */
export async function getEnabledPaymentMethod(id: string): Promise<PaymentMethod | null> {
  const method = await db.paymentMethod.findUnique({ where: { id } });
  if (!method || !method.enabled) return null;
  return method;
}

// ── Admin management (Phase 4, Chunk 3) ───────────────────────────────────
export interface ImageRef {
  url: string;
  publicId: string;
}

/**
 * Admin-facing method shape. Includes `enabled` + timestamps for the management
 * table but STILL strips gateway credentials (`paymentId`/`merchantId`) — those
 * stay server-only (Security Rules). Stripe uses env keys, not these fields.
 */
export interface AdminPaymentMethod extends PublicPaymentMethod {
  enabled: boolean;
  logoPublicId: string | null;
  qrPublicId: string | null;
  createdAt: Date;
  updatedAt: Date;
}

function toAdmin(m: PaymentMethod): AdminPaymentMethod {
  return {
    ...toPublic(m),
    enabled: m.enabled,
    logoPublicId: m.logoPublicId,
    qrPublicId: m.qrPublicId,
    createdAt: m.createdAt,
    updatedAt: m.updatedAt,
  };
}

/** All methods (enabled + disabled) for the admin table, ordered like checkout. */
export async function listAllPaymentMethods(): Promise<AdminPaymentMethod[]> {
  const methods = await db.paymentMethod.findMany({
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
  });
  return methods.map(toAdmin);
}

export async function getPaymentMethodForAdmin(
  id: string
): Promise<AdminPaymentMethod | null> {
  const m = await db.paymentMethod.findUnique({ where: { id } });
  return m ? toAdmin(m) : null;
}

export async function createPaymentMethod(
  data: PaymentMethodCreateInput,
  images?: { logo?: ImageRef | null; qr?: ImageRef | null }
): Promise<AdminPaymentMethod> {
  const created = await db.paymentMethod.create({
    data: {
      name: data.name,
      type: data.type,
      enabled: data.enabled,
      accountTitle: data.accountTitle,
      accountNumber: data.accountNumber,
      instructions: data.instructions,
      sortOrder: data.sortOrder,
      logoUrl: images?.logo?.url,
      logoPublicId: images?.logo?.publicId,
      qrUrl: images?.qr?.url,
      qrPublicId: images?.qr?.publicId,
    },
  });
  return toAdmin(created);
}

export async function updatePaymentMethod(
  id: string,
  data: PaymentMethodUpdateInput,
  images?: { logo?: ImageRef | null; qr?: ImageRef | null }
): Promise<AdminPaymentMethod> {
  const existing = await db.paymentMethod.findUnique({ where: { id } });
  if (!existing) throw new CheckoutError("Payment method not found", 404);

  const update: Prisma.PaymentMethodUpdateInput = {};
  if (data.name !== undefined) update.name = data.name;
  if (data.type !== undefined) update.type = data.type;
  if (data.enabled !== undefined) update.enabled = data.enabled;
  if (data.accountTitle !== undefined) update.accountTitle = data.accountTitle;
  if (data.accountNumber !== undefined) update.accountNumber = data.accountNumber;
  if (data.instructions !== undefined) update.instructions = data.instructions;
  if (data.sortOrder !== undefined) update.sortOrder = data.sortOrder;

  // Logo: new upload replaces (delete old); removeLogo clears it.
  if (images?.logo) {
    if (existing.logoPublicId) await deleteByPublicId(existing.logoPublicId);
    update.logoUrl = images.logo.url;
    update.logoPublicId = images.logo.publicId;
  } else if (data.removeLogo) {
    if (existing.logoPublicId) await deleteByPublicId(existing.logoPublicId);
    update.logoUrl = null;
    update.logoPublicId = null;
  }

  if (images?.qr) {
    if (existing.qrPublicId) await deleteByPublicId(existing.qrPublicId);
    update.qrUrl = images.qr.url;
    update.qrPublicId = images.qr.publicId;
  } else if (data.removeQr) {
    if (existing.qrPublicId) await deleteByPublicId(existing.qrPublicId);
    update.qrUrl = null;
    update.qrPublicId = null;
  }

  const updated = await db.paymentMethod.update({ where: { id }, data: update });
  return toAdmin(updated);
}

/**
 * Delete a payment method. Safe for order history: orders snapshot the payment
 * method *type* immutably (`Order.paymentMethodType`) and never reference this
 * config row by id, so removing it can't orphan a past order. The admin UI
 * still defaults to "disable" (non-destructive) and confirms deletes. Cleans up
 * Cloudinary assets.
 */
export async function deletePaymentMethod(id: string): Promise<void> {
  const existing = await db.paymentMethod.findUnique({ where: { id } });
  if (!existing) throw new CheckoutError("Payment method not found", 404);

  if (existing.logoPublicId) await deleteByPublicId(existing.logoPublicId);
  if (existing.qrPublicId) await deleteByPublicId(existing.qrPublicId);
  await db.paymentMethod.delete({ where: { id } });
}

export async function setPaymentMethodEnabled(
  id: string,
  enabled: boolean
): Promise<AdminPaymentMethod> {
  const existing = await db.paymentMethod.findUnique({ where: { id } });
  if (!existing) throw new CheckoutError("Payment method not found", 404);
  const updated = await db.paymentMethod.update({ where: { id }, data: { enabled } });
  return toAdmin(updated);
}

/** Persist a new display order (index in the array → sortOrder). */
export async function reorderPaymentMethods(orderedIds: string[]): Promise<void> {
  await db.$transaction(
    orderedIds.map((id, index) =>
      db.paymentMethod.update({ where: { id }, data: { sortOrder: index } })
    )
  );
}

// ── Stripe hosted checkout ───────────────────────────────────────────────
function appUrl(): string {
  return (
    process.env.NEXT_PUBLIC_APP_URL ||
    process.env.APP_URL ||
    "http://localhost:3000"
  ).replace(/\/$/, "");
}

/** PKR is a 2-decimal Stripe currency → amounts are in paisa (×100). */
function toStripeMinor(amount: number): number {
  return Math.round(amount * 100);
}

export interface StripeSessionLine {
  name: string;
  unitPrice: number;
  quantity: number;
}

/**
 * Create a Stripe Checkout Session for an already-created (pending) order using
 * SERVER totals. Stores the session id on the order. Returns the redirect URL.
 */
export async function createStripeCheckoutSession(args: {
  orderId: string;
  orderNumber: string;
  customerEmail: string;
  lines: StripeSessionLine[];
  deliveryCharge: number;
}): Promise<string> {
  const line_items: {
    price_data: {
      currency: string;
      product_data: { name: string };
      unit_amount: number;
    };
    quantity: number;
  }[] = args.lines.map((l) => ({
    price_data: {
      currency: CURRENCY.code.toLowerCase(),
      product_data: { name: l.name },
      unit_amount: toStripeMinor(l.unitPrice),
    },
    quantity: l.quantity,
  }));

  if (args.deliveryCharge > 0) {
    line_items.push({
      price_data: {
        currency: CURRENCY.code.toLowerCase(),
        product_data: { name: "Delivery" },
        unit_amount: toStripeMinor(args.deliveryCharge),
      },
      quantity: 1,
    });
  }

  const base = appUrl();
  const session = await stripe.checkout.sessions.create({
    mode: "payment",
    payment_method_types: ["card"],
    line_items,
    customer_email: args.customerEmail,
    // The webhook is authoritative; success page only shows a friendly message.
    success_url: `${base}/checkout/success?order=${encodeURIComponent(args.orderNumber)}`,
    cancel_url: `${base}/checkout?canceled=1`,
    metadata: { orderId: args.orderId, orderNumber: args.orderNumber },
  });

  await db.order.update({
    where: { id: args.orderId },
    data: { stripeSessionId: session.id },
  });

  if (!session.url) {
    throw new CheckoutError("Could not start the payment session.", 502);
  }
  return session.url;
}

// ── Manual payment proof (customer) ───────────────────────────────────────
export async function submitPaymentProof(args: {
  userId: string;
  orderId: string;
  payerName: string;
  payerPhone: string;
  reference?: string | null;
  proof?: { url: string; publicId: string } | null;
}) {
  const order = await db.order.findUnique({
    where: { id: args.orderId },
    include: { payment: true },
  });
  if (!order || order.userId !== args.userId) {
    throw new CheckoutError("Order not found", 404);
  }
  if (!order.payment) {
    throw new CheckoutError("No payment is associated with this order.", 400);
  }
  if (order.paymentMethodType === "STRIPE") {
    throw new CheckoutError("This order is paid online, not manually.", 400);
  }

  await db.payment.update({
    where: { orderId: args.orderId },
    data: {
      payerName: args.payerName,
      payerPhone: args.payerPhone,
      reference: args.reference ?? undefined,
      status: "SUBMITTED",
      ...(args.proof
        ? { proofUrl: args.proof.url, proofPublicId: args.proof.publicId }
        : {}),
    },
  });

  // Move the order into PAYMENT_PENDING (awaiting admin verification) if still PENDING.
  if (order.orderStatus === "PENDING") {
    await transitionOrder(args.orderId, {
      status: "PAYMENT_PENDING",
      message: "Payment proof submitted; awaiting verification",
      changedBy: args.userId,
    });
  }

  return { ok: true };
}

// ── Admin verification (used by Phase 4 admin UI; service ready now) ──────
export async function verifyManualPayment(adminId: string, orderId: string) {
  const order = await db.order.findUnique({
    where: { id: orderId },
    include: { payment: true },
  });
  if (!order) throw new CheckoutError("Order not found", 404);
  if (order.paymentMethodType === "STRIPE") {
    throw new CheckoutError(
      "Stripe orders are confirmed automatically via webhook, not here.",
      400
    );
  }
  if (!order.payment) {
    throw new CheckoutError("No payment is associated with this order.", 400);
  }
  if (order.payment.status === "VERIFIED" || order.payment.status === "PAID") {
    throw new CheckoutError("This payment has already been verified.", 409);
  }

  await db.payment.update({
    where: { orderId },
    data: { status: "VERIFIED", verifiedById: adminId, verifiedAt: new Date() },
  });

  return transitionOrder(orderId, {
    status: "PAYMENT_VERIFIED",
    message: "Payment verified by admin",
    changedBy: adminId,
    paymentStatus: "VERIFIED",
  });
}

export async function rejectManualPayment(
  adminId: string,
  orderId: string,
  reason: string
) {
  const order = await db.order.findUnique({
    where: { id: orderId },
    include: { payment: true },
  });
  if (!order) throw new CheckoutError("Order not found", 404);
  if (order.paymentMethodType === "STRIPE") {
    throw new CheckoutError("Stripe payments cannot be rejected manually.", 400);
  }
  if (!order.payment) {
    throw new CheckoutError("No payment is associated with this order.", 400);
  }
  if (order.payment.status === "VERIFIED" || order.payment.status === "PAID") {
    throw new CheckoutError("A verified payment cannot be rejected.", 409);
  }

  await db.payment.update({
    where: { orderId },
    data: { status: "REJECTED", rejectionReason: reason, verifiedById: adminId },
  });

  return transitionOrder(orderId, {
    status: "PAYMENT_FAILED",
    message: `Payment rejected: ${reason}`,
    changedBy: adminId,
    paymentStatus: "REJECTED",
  });
}
