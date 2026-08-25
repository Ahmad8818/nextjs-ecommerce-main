import { z } from "zod";

/**
 * Admin operations validation (Phase 4). Admin endpoints are gated by
 * requireAdmin() server-side; these schemas validate the shape of admin
 * intent (list filters, status transitions, payment verify/reject).
 */

export const ORDER_STATUSES = [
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
] as const;

export const PAYMENT_STATUSES = [
  "PENDING",
  "SUBMITTED",
  "VERIFIED",
  "REJECTED",
  "PAID",
  "FAILED",
  "REFUNDED",
] as const;

// ── Admin order list ──────────────────────────────────────────────────────
export const adminOrderListQuerySchema = z.object({
  cursor: z.string().trim().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20),
  status: z.enum(ORDER_STATUSES).optional(),
  paymentStatus: z.enum(PAYMENT_STATUSES).optional(),
  q: z.string().trim().max(120).optional(),
});
export type AdminOrderListQuery = z.infer<typeof adminOrderListQuerySchema>;

// ── Order status transition ─────────────────────────────────────────────
export const orderTransitionSchema = z.object({
  status: z.enum(ORDER_STATUSES),
  message: z.string().trim().max(500).optional().nullable(),
});
export type OrderTransitionInput = z.infer<typeof orderTransitionSchema>;

// ── Manual payment verify / reject ──────────────────────────────────────
export const paymentActionSchema = z
  .object({
    action: z.enum(["verify", "reject"]),
    reason: z.string().trim().max(500).optional().nullable(),
  })
  .superRefine((data, ctx) => {
    if (data.action === "reject" && !data.reason?.trim()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "A reason is required to reject a payment",
        path: ["reason"],
      });
    }
  });
export type PaymentActionInput = z.infer<typeof paymentActionSchema>;

// ── Notifications (admin bell) ────────────────────────────────────────────
export const notificationListQuerySchema = z.object({
  cursor: z.string().trim().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(50).default(15),
  // Query string: only the literal "true" means unread-only.
  unreadOnly: z
    .string()
    .optional()
    .transform((v) => v === "true"),
});
export type NotificationListQuery = z.infer<typeof notificationListQuerySchema>;

export const notificationReadSchema = z
  .object({
    id: z.string().trim().min(1).optional(),
    all: z.boolean().optional(),
  })
  .superRefine((data, ctx) => {
    if (!data.id && !data.all) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Provide a notification id or all: true",
        path: ["id"],
      });
    }
  });
export type NotificationReadInput = z.infer<typeof notificationReadSchema>;

// ── User / role management ──────────────────────────────────────────────
export const ROLES = ["USER", "ADMIN"] as const;

export const adminUserListQuerySchema = z.object({
  cursor: z.string().trim().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20),
  role: z.enum(ROLES).optional(),
  q: z.string().trim().max(120).optional(),
});
export type AdminUserListQuery = z.infer<typeof adminUserListQuerySchema>;

export const userRoleUpdateSchema = z.object({
  role: z.enum(ROLES),
});
export type UserRoleUpdateInput = z.infer<typeof userRoleUpdateSchema>;

// ── Inventory (variant stock) ─────────────────────────────────────────────
export const INVENTORY_FILTERS = ["all", "low", "out"] as const;

export const adminInventoryListQuerySchema = z.object({
  cursor: z.string().trim().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20),
  filter: z.enum(INVENTORY_FILTERS).default("all"),
  q: z.string().trim().max(120).optional(),
});
export type AdminInventoryListQuery = z.infer<typeof adminInventoryListQuerySchema>;

export const inventoryUpdateSchema = z
  .object({
    stockQuantity: z.coerce.number().int().min(0).max(1_000_000).optional(),
    lowStockThreshold: z.coerce.number().int().min(0).max(1_000_000).optional(),
    active: z.boolean().optional(),
  })
  .refine(
    (d) =>
      d.stockQuantity !== undefined ||
      d.lowStockThreshold !== undefined ||
      d.active !== undefined,
    { message: "Provide at least one field to update." }
  );
export type InventoryUpdateInput = z.infer<typeof inventoryUpdateSchema>;

// ── Returns admin ─────────────────────────────────────────────────────────
export const RETURN_STATUSES = [
  "REQUESTED",
  "APPROVED",
  "REJECTED",
  "PROCESSING",
  "REFUNDED",
] as const;

export const adminReturnListQuerySchema = z.object({
  cursor: z.string().trim().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20),
  status: z.enum(RETURN_STATUSES).optional(),
});
export type AdminReturnListQuery = z.infer<typeof adminReturnListQuerySchema>;

// ── Size management ─────────────────────────────────────────────────────
export const sizeCreateSchema = z.object({
  categoryId: z.string().trim().min(1, "Category is required"),
  sizes: z
    .array(z.string().trim().min(1).max(60))
    .min(1, "Provide at least one size")
    .max(50, "Too many sizes at once"),
});
export type SizeCreateInput = z.infer<typeof sizeCreateSchema>;

export const sizeUpdateSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(60),
});
export type SizeUpdateInput = z.infer<typeof sizeUpdateSchema>;
