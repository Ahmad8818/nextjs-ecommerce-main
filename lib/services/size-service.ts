import { db } from "@/lib/db";

/**
 * Size management (Phase 4, Chunk 4).
 *
 * Sizes are shared reference data (linked to categories, products and variants).
 * Category links are owned by the size and are removed with it. Product and
 * variant references still block deletion because they represent catalog data.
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

/** Delete a size when it is not used by a product or variant. */
export async function deleteSizeSafe(id: string) {
  return db.$transaction(async (tx) => {
    const size = await tx.size.findUnique({ where: { id } });
    if (!size) throw new SizeServiceError("Size not found", 404);

    const [variants, productSizes, categorySizes] = await Promise.all([
      tx.productVariant.count({ where: { sizeId: id } }),
      tx.productSize.count({ where: { sizeId: id } }),
      tx.categorySize.count({ where: { sizeId: id } }),
    ]);
    const productReferences = variants + productSizes;
    if (productReferences > 0) {
      throw new SizeServiceError(
        `This size is used by ${productReferences} product reference${productReferences === 1 ? "" : "s"}. Remove those references before deleting it.`,
        409,
        { variants, productSizes, categorySizes }
      );
    }

    await tx.categorySize.deleteMany({ where: { sizeId: id } });
    await tx.size.delete({ where: { id } });
    return { ok: true, removedCategoryLinks: categorySizes };
  });
}
