import { db } from "@/lib/db";
import { deleteFromCloudinary } from "@/lib/cloudinary";
import { auth } from "@clerk/nextjs";
import { NextResponse } from "next/server";

export async function DELETE(
  req: Request,
  { params }: { params: { id: string } }
) {
  const { id } = params;
  const { userId } = auth();

  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    // 1. Collect the product's image URLs before deleting the record
    const product = await db.product.findUnique({
      where: { id },
      select: { imageURLs: true },
    });

    // 2. Delete related ProductSize records
    await db.productSize.deleteMany({ where: { productId: id } });

    // 3. Delete related OrderItem records
    await db.orderItem.deleteMany({ where: { productId: id } });

    // 4. Delete the product record
    await db.product.delete({ where: { id } });

    // 5. Delete images from Cloudinary (non-blocking — best-effort)
    if (product?.imageURLs?.length) {
      await Promise.allSettled(
        product.imageURLs.map((url) => deleteFromCloudinary(url))
      );
    }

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
    const product = await db.product.findUnique({
      where: { id },
      include: { productSizes: true },
    });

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
