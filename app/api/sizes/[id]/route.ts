import { db } from "@/lib/db";
import { notFound, ok, serverError } from "@/lib/api-response";

/**
 * Category-scoped size read: [id] is a categoryId, returns that category's
 * sizes (consumed by the product forms). Admin size mutations live under
 * /api/admin/sizes/[id] (AD-12) to avoid overloading this route.
 */
export async function GET(req: Request, { params }: { params: { id: string } }) {
  const { id } = params;

  try {
    const category = await db.category.findUnique({
      where: { id },
      include: {
        categorySizes: {
          include: { size: true },
        },
      },
    });

    if (!category) return notFound("Category not found");

    const sizesForCategory = category.categorySizes.map((cs) => cs.size);
    return ok(sizesForCategory);
  } catch (error) {
    console.error("[SIZES_CATEGORY_GET]", error);
    return serverError("Internal Server Error");
  }
}
