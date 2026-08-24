import { db } from "@/lib/db";
import { deleteByPublicId, deleteFromCloudinary } from "@/lib/cloudinary";
import { requireAdmin } from "@/lib/authz";
import { getProductDetail } from "@/lib/services/product-service";
import { NextResponse } from "next/server";

export async function DELETE(
  req: Request,
  { params }: { params: { id: string } }
) {
  const gate = await requireAdmin();
  if (gate instanceof NextResponse) return gate;

  const { id } = params;
  try {
    // 1. Collect the product's image references before deleting the record
    const product = await db.product.findUnique({
      where: { id },
      select: { imageURLs: true, imagePublicIds: true },
    });

    // 2. Delete owned children: legacy size rows + authoritative variants.
    //    Variants are owned by the product; leaving them behind would orphan
    //    inventory rows (they'd surface as "(deleted product)"). Order history
    //    is unaffected — OrderItem snapshots the variant and its variantId
    //    reference is nullable / release logic guards on a missing variant.
    await db.productSize.deleteMany({ where: { productId: id } });
    await db.productVariant.deleteMany({ where: { productId: id } });

    // 3. Detach the product from historical order items (preserve the order
    //    snapshot; never hard-delete purchase history). productId is nullable.
    await db.orderItem.updateMany({
      where: { productId: id },
      data: { productId: null },
    });

    // 4. Delete the product record
    await db.product.delete({ where: { id } });

    // 5. Delete images from Cloudinary (best-effort). Prefer public_id; fall
    //    back to URL parsing for legacy records without stored public_ids.
    const publicIds = product?.imagePublicIds ?? [];
    const urls = product?.imageURLs ?? [];
    await Promise.allSettled([
      ...publicIds.map((pid) => deleteByPublicId(pid)),
      ...urls.filter((_, i) => !publicIds[i]).map((url) => deleteFromCloudinary(url)),
    ]);

    return NextResponse.json({ message: "Product deleted successfully" });
  } catch (error) {
    console.error("[PRODUCT_DELETE]", error);
    return NextResponse.json(
      { error: "Error deleting product" },
      { status: 500 }
    );
  }
}

export async function GET(
  req: Request,
  { params }: { params: { id: string } }
) {
  const { id } = params;

  try {
    const product = await getProductDetail(id);

    if (!product) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 });
    }

    return NextResponse.json(product);
  } catch (error) {
    console.error("[PRODUCT_GET_BY_ID]", error);
    return NextResponse.json(
      { error: "Error getting product" },
      { status: 500 }
    );
  }
}
