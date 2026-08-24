import { db } from "@/lib/db";

/**
 * Size management (Phase 4, Chunk 4).
 *
 * Sizes are shared reference data (linked to categories, products and variants).
 * Deletion must be audit-safe: a size that is still referenced by a
 * ProductVariant / ProductSize / CategorySize cannot be hard-deleted, or those
 * rows would point at a missing size. The admin is told to detach it first.
 *
 * NOTE: size *mutations* live under /api/admin/sizes/[id] — the pre-existing
 * /api/sizes/[id] route is category-scoped (returns a category's sizes) and is
 * consumed by the product forms, so it is left untouched.
 */

export class SizeServiceError extends Error {
  status: number;
  details?: unknown;
  constructor(message: string, status = 400, details?: unknown) {
    super(message);
    this.name = "SizeServiceError";
    this.status = status;
    this.details = details;
  }
}

/** All sizes with reference counts (usage), newest first. */
export async function listSizesWithUsage() {
  return db.size.findMany({
    orderBy: { createdAt: "desc" },
    include: {
      _count: {
        select: { productSizes: true, categorySizes: true, variants: true },
      },
    },
  });
}

export async function renameSize(id: string, name: string) {
  const size = await db.size.findUnique({ where: { id } });
  if (!size) throw new SizeServiceError("Size not found", 404);
  return db.size.update({ where: { id }, data: { name } });
}

/**
 * Delete a size only when it is not referenced anywhere. Referenced sizes are
 * blocked with a 409 + a count of what still uses them (audit-safe delete).
 */
export async function deleteSizeSafe(id: string) {
  const size = await db.size.findUnique({ where: { id } });
  if (!size) throw new SizeServiceError("Size not found", 404);

  const [variants, productSizes, categorySizes] = await Promise.all([
    db.productVariant.count({ where: { sizeId: id } }),
    db.productSize.count({ where: { sizeId: id } }),
    db.categorySize.count({ where: { sizeId: id } }),
  ]);
  const inUse = variants + productSizes + categorySizes;
  if (inUse > 0) {
    throw new SizeServiceError(
      `This size is used by ${inUse} item${inUse === 1 ? "" : "s"} (variants/products/categories). Remove those references before deleting it.`,
      409,
      { variants, productSizes, categorySizes }
    );
  }

  await db.size.delete({ where: { id } });
  return { ok: true };
}
