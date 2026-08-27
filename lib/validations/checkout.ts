import { z } from "zod";

/**
 * Checkout / order / address / payment validation (Phase 3).
 *
 * Security Rules: the client sends IDENTIFIERS + INTENT ONLY. It never sends
 * prices, discounts, delivery charges, or totals — the server recomputes every
 * monetary value from the DB (see lib/services/checkout-service.ts). These
 * schemas therefore validate only the shape of what the client is allowed to
 * choose: which variant, how many, which address, which payment method.
 */

// ── Primitives ────────────────────────────────────────────────────────
const phone = z
  .string()
  .trim()
  .min(7, "Enter a valid phone number")
  .max(20, "Phone number is too long")
  .regex(/^[+()\-\s0-9]+$/, "Phone number contains invalid characters");

const nonEmpty = (label: string, max = 120) =>
  z.string().trim().min(1, `${label} is required`).max(max, `${label} is too long`);

// ── Address ───────────────────────────────────────────────────────────
export const addressInputSchema = z.object({
  fullName: nonEmpty("Full name", 120),
  phone,
  country: nonEmpty("Country", 60),
  city: nonEmpty("City", 60),
  area: z.string().trim().max(120).optional().nullable(),
  addressLine: nonEmpty("Address", 240),
  postalCode: z.string().trim().max(20).optional().nullable(),
  isDefault: z.boolean().optional().default(false),
});
export type AddressInput = z.infer<typeof addressInputSchema>;

export const addressUpdateSchema = addressInputSchema.partial();
export type AddressUpdateInput = z.infer<typeof addressUpdateSchema>;

// ── Cart lines (what the client is allowed to send) ─────────────────────
export const cartLineSchema = z.object({
  variantId: z.string().trim().min(1, "Missing variant"),
  quantity: z
    .number()
    .int("Quantity must be a whole number")
    .min(1, "Quantity must be at least 1")
    .max(99, "Quantity is too high"),
});
export type CartLineInput = z.infer<typeof cartLineSchema>;

const itemsArray = z
  .array(cartLineSchema)
  .min(1, "Your cart is empty")
  .max(100, "Too many items");

// ── Region (for delivery calc when previewing without a saved address) ──
export const regionSchema = z.object({
  country: z.string().trim().min(1).max(60),
  city: z.string().trim().max(60).optional().nullable(),
});
export type RegionInput = z.infer<typeof regionSchema>;

// ── Checkout preview (server quote: totals + delivery) ──────────────────
export const checkoutPreviewSchema = z.object({
  items: itemsArray,
  addressId: z.string().trim().min(1).optional(),
  region: regionSchema.optional(),
});
export type CheckoutPreviewInput = z.infer<typeof checkoutPreviewSchema>;

// ── Place order ─────────────────────────────────────────────────────────
export const checkoutCreateSchema = z
  .object({
    items: itemsArray,
    // Either a saved address id OR a one-time address object (exactly one).
    addressId: z.string().trim().min(1).optional(),
    address: addressInputSchema.optional(),
    saveAddress: z.boolean().optional().default(false),
    paymentMethodId: z.string().trim().min(1, "Choose a payment method"),
    // Idempotency: client generates a UUID per checkout attempt (double-submit guard).
    idempotencyKey: z.string().trim().min(8, "Missing idempotency key").max(100),
    // Manual methods (JazzCash/Easypaisa/Bank) require payer identity up front.
    // Used only for transfer methods. Receipt image is uploaded separately (optional).
    payerName: z.string().trim().max(120).optional(),
    payerPhone: z.string().trim().max(20).optional(),
    reference: z.string().trim().max(120).optional(),
  })
  .superRefine((data, ctx) => {
    if (!data.addressId && !data.address) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "A shipping address is required",
        path: ["address"],
      });
    }
  });
export type CheckoutCreateInput = z.infer<typeof checkoutCreateSchema>;

// ── Manual payment proof (multipart: payer fields + optional receipt) ────
export const paymentProofSchema = z.object({
  payerName: nonEmpty("Payer name", 120),
  payerPhone: phone,
  reference: z.string().trim().max(120).optional().nullable(),
});
export type PaymentProofInput = z.infer<typeof paymentProofSchema>;

// ── Customer order actions ──────────────────────────────────────────────
export const cancelOrderSchema = z.object({
  reason: z.string().trim().max(500).optional().nullable(),
});
export type CancelOrderInput = z.infer<typeof cancelOrderSchema>;

export const returnRequestSchema = z.object({
  reason: nonEmpty("Reason", 240),
  note: z.string().trim().max(1000).optional().nullable(),
});
export type ReturnRequestInput = z.infer<typeof returnRequestSchema>;

// ── Profile ──────────────────────────────────────────────────────────────
export const profileUpdateSchema = z.object({
  name: z.string().trim().min(1).max(120).optional(),
  phone: z.string().trim().max(20).optional().nullable(),
});
export type ProfileUpdateInput = z.infer<typeof profileUpdateSchema>;

// ── Order list query (customer + admin) ─────────────────────────────────
export const orderListQuerySchema = z.object({
  cursor: z.string().trim().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(50).default(10),
  status: z
    .enum([
      "PENDING",
      "PAYMENT_PENDING",
      "PAYMENT_VERIFIED",
      "CONFIRMED",
      "PROCESSING",
      "PACKED",
      "SHIPPED",
      "OUT_FOR_DELIVERY",
      "DELIVERED",
      "CANCELLED",
      "PAYMENT_FAILED",
      "RETURN_REQUESTED",
      "RETURN_APPROVED",
      "RETURN_REJECTED",
      "REFUNDED",
    ])
    .optional(),
});
export type OrderListQuery = z.infer<typeof orderListQuerySchema>;
