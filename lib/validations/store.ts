import { z } from "zod";

/**
 * Store-ops validation (Phase 4, Chunk 3): store settings, payment methods,
 * delivery charges. All admin-gated server-side; these validate intent shape.
 */

// ── Store settings ────────────────────────────────────────────────────────
const optionalTrimmed = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .nullable()
    // Normalise "" → null so clearing a field persists as null, not "".
    .transform((v) => (v == null || v === "" ? null : v));

export const storeSettingsUpdateSchema = z.object({
  storeName: z.string().trim().min(1, "Store name is required").max(120).optional(),
  description: optionalTrimmed(500),
  currencyCode: z
    .string()
    .trim()
    .regex(/^[A-Za-z]{3}$/, "Use a 3-letter currency code")
    .transform((v) => v.toUpperCase())
    .optional(),
  currencySymbol: z.string().trim().min(1).max(6).optional(),
  deliveryRatePerKg: z.coerce
    .number()
    .min(0, "Delivery rate cannot be negative")
    .max(10000, "Delivery rate is too large")
    .optional(),
  supportEmail: z
    .string()
    .trim()
    .email("Enter a valid email")
    .optional()
    .nullable()
    .or(z.literal("").transform(() => null)),
  storePhone: optionalTrimmed(40),
  whatsapp: optionalTrimmed(40),
  address: optionalTrimmed(300),
  supportHours: optionalTrimmed(120),
  social: z.record(z.string(), z.string().trim().max(300)).optional().nullable(),
});
export type StoreSettingsInput = z.infer<typeof storeSettingsUpdateSchema>;

// ── Payment methods ─────────────────────────────────────────────────────────
export const PAYMENT_METHOD_TYPES = [
  "COD",
  "JAZZCASH",
  "EASYPAISA",
  "BANK_TRANSFER",
] as const;

export const paymentMethodCreateSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(80),
  type: z.enum(PAYMENT_METHOD_TYPES),
  enabled: z.boolean().optional().default(true),
  accountTitle: optionalTrimmed(120),
  accountNumber: optionalTrimmed(120),
  instructions: optionalTrimmed(1000),
  sortOrder: z.coerce.number().int().min(0).max(9999).optional().default(0),
});
export type PaymentMethodCreateInput = z.infer<typeof paymentMethodCreateSchema>;

// All fields optional on update; image add/remove handled out-of-band (multipart).
export const paymentMethodUpdateSchema = z.object({
  name: z.string().trim().min(1).max(80).optional(),
  type: z.enum(PAYMENT_METHOD_TYPES).optional(),
  enabled: z.boolean().optional(),
  accountTitle: optionalTrimmed(120),
  accountNumber: optionalTrimmed(120),
  instructions: optionalTrimmed(1000),
  sortOrder: z.coerce.number().int().min(0).max(9999).optional(),
  // Explicit image removals (publicId cleared + Cloudinary asset deleted).
  removeLogo: z.boolean().optional(),
  removeQr: z.boolean().optional(),
});
export type PaymentMethodUpdateInput = z.infer<typeof paymentMethodUpdateSchema>;

export const paymentMethodReorderSchema = z.object({
  orderedIds: z.array(z.string().trim().min(1)).min(1).max(50),
});
export type PaymentMethodReorderInput = z.infer<typeof paymentMethodReorderSchema>;

// ── Delivery charges ──────────────────────────────────────────────────────
export const deliveryChargeCreateSchema = z.object({
  country: z.string().trim().min(1, "Country is required").max(80),
  city: optionalTrimmed(80),
  charge: z.coerce.number().min(0, "Charge cannot be negative").max(1_000_000),
  isDefault: z.boolean().optional().default(false),
  active: z.boolean().optional().default(true),
});
export type DeliveryChargeCreateInput = z.infer<typeof deliveryChargeCreateSchema>;

export const deliveryChargeUpdateSchema = z.object({
  country: z.string().trim().min(1).max(80).optional(),
  city: optionalTrimmed(80),
  charge: z.coerce.number().min(0).max(1_000_000).optional(),
  isDefault: z.boolean().optional(),
  active: z.boolean().optional(),
});
export type DeliveryChargeUpdateInput = z.infer<typeof deliveryChargeUpdateSchema>;
