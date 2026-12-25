import { z } from "zod";

/**
 * Shared catalog validation schemas (products, variants, categories,
 * billboards, deals) + storefront list/search query parsing.
 *
 * Rules honoured here:
 *  - Every mutating catalog endpoint validates with zod (Security Rules).
 *  - The client sends identifiers + intent only; price/stock/discount are
 *    numbers the SERVER re-derives authoritative pricing from (see
 *    lib/services/pricing.ts). We still validate their shape/bounds.
 */

// ── Primitives ────────────────────────────────────────────────────────
const money = z
  .number()
  .finite("Must be a finite number")
  .min(0, "Cannot be negative")
  .max(100_000_000, "Value is too large");

const intNonNeg = z
  .number()
  .int("Must be a whole number")
  .min(0, "Cannot be negative")
  .max(1_000_000, "Value is too large");

const percent = z
  .number()
  .min(0, "Cannot be negative")
  .max(90, "Discount cannot exceed 90%");

const optionalId = z.string().trim().min(1).optional().nullable();

const weightKg = z.coerce
  .number()
  .refine((value) => Number.isFinite(value), "Weight must be a valid number")
  .refine((value) => value > 0, "Weight must be greater than 0")
  .refine((value) => value <= 1000, "Weight must be realistic for shipping")
  .refine(
    (value) => Math.abs(value * 1000 - Math.round(value * 1000)) < 1e-6,
    "Weight precision is limited to 3 decimal places"
  );

// ── Product variants ──────────────────────────────────────────────────
export const variantInputSchema = z.object({
  // Existing variant id (present when editing an already-persisted variant).
  id: z.string().trim().min(1).optional(),
  sizeId: optionalId,
  sizeName: z.string().trim().max(40).optional().nullable(),
  color: z.string().trim().max(40).optional().nullable(),
  colorHex: z.string().trim().regex(/^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/, "Colour hex must look like #RRGGBB").optional().nullable(),
  colorImage: z.string().trim().url().max(2048).optional().nullable(),
  colorImagePublicId: z.string().trim().max(512).optional().nullable(),
  sku: z
    .string()
    .trim()
    .min(1, "SKU is required")
    .max(60, "SKU is too long")
    .regex(/^[A-Za-z0-9._-]+$/, "SKU may use letters, numbers, . _ -"),
  price: money,
  weightKg,
  stockQuantity: intNonNeg.default(0),
  lowStockThreshold: intNonNeg.default(5),
  active: z.boolean().default(true),
});

export type VariantInput = z.infer<typeof variantInputSchema>;

// ── Products ──────────────────────────────────────────────────────────
// The JSON blob sent alongside multipart image files on create.
export const productCreateSchema = z
  .object({
    title: z.string().trim().min(4, "Title must be at least 4 characters").max(140),
    description: z
      .string()
      .trim()
      .min(4, "Description must be at least 4 characters")
      .max(5000),
    price: money,
    discount: percent.optional(),
    featured: z.boolean().default(false),
    active: z.boolean().default(true),
    category: z.string().trim().min(1, "Category is required"),
    categoryId: z.string().trim().min(1, "Category is required"),
    // Legacy per-category size tags (kept for back-compat with simple products).
    sizes: z
      .array(z.object({ id: z.string().trim().min(1), name: z.string().trim().min(1) }))
      .optional()
      .default([]),
    // New: authoritative per-variant price/stock/sku.
    variants: z.array(variantInputSchema).optional().default([]),
  })
  .superRefine((data, ctx) => {
    // SKUs must be unique within the product payload.
    const seen = new Set<string>();
    data.variants.forEach((v, i) => {
      const key = v.sku.toLowerCase();
      if (seen.has(key)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Duplicate SKU "${v.sku}"`,
          path: ["variants", i, "sku"],
        });
      }
      seen.add(key);
    });
  });

export type ProductCreateInput = z.infer<typeof productCreateSchema>;

export const productUpdateSchema = z
  .object({
    title: z.string().trim().min(4).max(140).optional(),
    description: z.string().trim().min(4).max(5000).optional(),
    price: money.optional(),
    discount: percent.optional().nullable(),
    featured: z.boolean().optional(),
    active: z.boolean().optional(),
    category: z.string().trim().min(1).optional(),
    categoryId: z.string().trim().min(1).optional(),
    sizes: z
      .array(z.object({ id: z.string().trim().min(1), name: z.string().trim().min(1) }))
      .optional(),
    variants: z.array(variantInputSchema).optional(),
    // publicIds of existing images to remove during an edit.
    removeImagePublicIds: z.array(z.string().trim().min(1)).optional().default([]),
    // Legacy images may have a Cloudinary URL but no stored publicId.
    removeImageUrls: z.array(z.string().url()).optional().default([]),
  })
  .superRefine((data, ctx) => {
    if (!data.variants) return;
    const seen = new Set<string>();
    data.variants.forEach((v, i) => {
      const key = v.sku.toLowerCase();
      if (seen.has(key)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Duplicate SKU "${v.sku}"`,
          path: ["variants", i, "sku"],
        });
      }
      seen.add(key);
    });
  });

export type ProductUpdateInput = z.infer<typeof productUpdateSchema>;

// ── Categories ────────────────────────────────────────────────────────
export const categoryCreateSchema = z.object({
  category: z.string().trim().min(2, "Category must be at least 2 characters").max(60),
  active: z.boolean().default(true),
  sortOrder: intNonNeg.optional(),
  // Legacy fields kept optional so old admin flows don't break; billboards no
  // longer own categories (link now lives on Billboard.categoryId).
  billboard: z.string().trim().optional().nullable(),
  billboardId: z.string().trim().optional().nullable(),
});

export type CategoryCreateInput = z.infer<typeof categoryCreateSchema>;

export const categoryUpdateSchema = categoryCreateSchema.partial();
export type CategoryUpdateInput = z.infer<typeof categoryUpdateSchema>;

// ── Billboards (hero slides) ──────────────────────────────────────────
// No title — a billboard is an image that links to a category.
export const billboardCreateSchema = z.object({
  categoryId: z.string().trim().min(1).optional().nullable(),
  active: z.boolean().default(true),
  sortOrder: intNonNeg.optional(),
});

export type BillboardCreateInput = z.infer<typeof billboardCreateSchema>;

export const billboardUpdateSchema = billboardCreateSchema.partial();
export type BillboardUpdateInput = z.infer<typeof billboardUpdateSchema>;

// ── Deals ─────────────────────────────────────────────────────────────
export const dealCreateSchema = z
  .object({
    title: z.string().trim().min(3, "Title must be at least 3 characters").max(120),
    description: z.string().trim().max(500).optional().nullable(),
    type: z.enum(["PERCENTAGE", "FIXED", "BUY_X_GET_Y"]),
    value: money,
    targetType: z.enum(["PRODUCT", "CATEGORY", "STORE"]),
    productIds: z.array(z.string().trim().min(1)).optional().default([]),
    categoryIds: z.array(z.string().trim().min(1)).optional().default([]),
    buyX: intNonNeg.optional().nullable(),
    getY: intNonNeg.optional().nullable(),
    startAt: z.coerce.date(),
    endAt: z.coerce.date(),
    active: z.boolean().default(true),
    usageLimit: intNonNeg
      .refine((value) => value > 0, "Usage limit must be greater than 0")
      .optional()
      .nullable(),
  })
  .superRefine((data, ctx) => {
    if (data.endAt <= data.startAt) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "End date must be after the start date",
        path: ["endAt"],
      });
    }
    if (data.type === "PERCENTAGE" && data.value > 90) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Percentage cannot exceed 90%",
        path: ["value"],
      });
    }
    if (data.type !== "BUY_X_GET_Y" && data.value <= 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Discount value must be greater than 0",
        path: ["value"],
      });
    }
    if (data.type === "BUY_X_GET_Y" && data.value !== 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Buy X Get Y deals must have a zero price value",
        path: ["value"],
      });
    }
    if (data.type === "BUY_X_GET_Y" && (!data.buyX || !data.getY)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Buy X Get Y deals require both buyX and getY",
        path: ["buyX"],
      });
    }
    if (data.targetType === "PRODUCT" && data.productIds.length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Select at least one product",
        path: ["productIds"],
      });
    }
    if (data.targetType === "CATEGORY" && data.categoryIds.length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Select at least one category",
        path: ["categoryIds"],
      });
    }
  });

export type DealCreateInput = z.infer<typeof dealCreateSchema>;
export const dealUpdateSchema = dealCreateSchema; // full replace on edit
export type DealUpdateInput = DealCreateInput;

// ── Storefront queries ────────────────────────────────────────────────
export const PRODUCT_SORTS = [
  "latest-arrivals",
  "price-low-to-high",
  "price-high-to-low",
] as const;

export const productListQuerySchema = z.object({
  cursor: z.string().trim().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(48).default(12),
  category: z.string().trim().min(1).optional(),
  q: z.string().trim().max(120).optional(),
  sort: z.enum(PRODUCT_SORTS).optional(),
  minPrice: z.coerce.number().min(0).optional(),
  maxPrice: z.coerce.number().min(0).optional(),
  featured: z
    .enum(["true", "false"])
    .optional()
    .transform((v) => (v === undefined ? undefined : v === "true")),
  dealsOnly: z
    .enum(["true", "false"])
    .optional()
    .transform((v) => (v === undefined ? undefined : v === "true")),
});

export type ProductListQuery = z.infer<typeof productListQuerySchema>;

export const searchQuerySchema = z.object({
  q: z.string().trim().min(1, "Query is required").max(120),
  limit: z.coerce.number().int().min(1).max(10).default(6),
});
